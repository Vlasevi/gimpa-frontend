// components/matriculas/MatriculasEstudiantes.tsx
import { useState, useEffect, useRef, lazy, Suspense } from "react";
import { Step1Verification } from "./Step1Verification";
import { Step2GradeSelection } from "./Step2GradeSelection";
import { Step3StudentData } from "./Step3StudentData";
import { CONSENT_VERSION, PrivacyConsentStep } from "@/components/consent";
import { normalizeStudentData } from "@/utils/studentData";
import { ToastMessage } from "@/components/ui/ToastMessage";
import { useToastMessage } from "@/hooks/useToastMessage";
import { uploadPendingPhotos } from "./photoSync";
const Step4Documents = lazy(() =>
  import("./Step4Documents").then((m) => ({ default: m.Step4Documents })),
);
import { Step4Esign } from "./Step4Esign";
import { Step5Documents } from "./Step5Documents";
import { Step6Confirmation } from "./Step6Confirmation";
import { EnrollmentBlockedMessage } from "./EnrollmentBlockedMessage";
import { useAuth } from "@/components/Login/loginLogic";
import { apiUrl, API_ENDPOINTS, apiFetch } from "@/utils/api";

// Tipado de la respuesta del backend (estructura optimizada)
export interface EnrollmentResponse {
  actual_enrollment: {
    id: number;
    grade: {
      id: number;
      name: string;
      description: string;
    };
    academic_year: number;
    status: string;
    is_editable: boolean;
    is_first_enrollment: boolean;
    needs_correction: boolean;
    correction_comment: string | null;
  } | null;
  suggested_enrollment: {
    grade: {
      id: number;
      name: string;
      description: string;
    };
    academic_year: number;
  } | null;
  eligibility: {
    can_enroll: boolean;
    message: string;
    existing_data: Record<string, any>;
  };
}

// Firma electrónica (DocuSeal). Apagada por defecto: se mantiene el flujo de firma por imagen.
const ESIGN_ENABLED = import.meta.env.VITE_FEATURE_ESIGN === "true";

export const MatriculasEstudiantes = () => {
  const { toast, showToast } = useToastMessage(8000);
  const [currentStep, setCurrentStep] = useState(1);
  const [enrollmentInfo, setEnrollmentInfo] =
    useState<EnrollmentResponse | null>(null);
  const [formData, setFormData] = useState<any>({});
  const [documents, setDocuments] = useState<any>({}); // Store all preloaded documents
  const [uploadedFiles, setUploadedFiles] = useState<any>({}); // Store new uploaded files separately
  const [loadingEligibility, setLoadingEligibility] = useState(true); // Loading state
  const [unsignedPdfs, setUnsignedPdfs] = useState<{
    contrato: Uint8Array | null;
    pagare: Uint8Array | null;
    hoja_matricula: Uint8Array | null;
    signers: { label: string; key: string }[];
    signatureFields: Record<string, Record<string, { page: number; x: number; y: number; w: number; h: number }>>;
  }>({ contrato: null, pagare: null, hoja_matricula: null, signers: [], signatureFields: {} });
  const [signedPdfs, setSignedPdfs] = useState<{
    contrato: Uint8Array | null;
    pagare: Uint8Array | null;
    hoja_matricula: Uint8Array | null;
  }>({ contrato: null, pagare: null, hoja_matricula: null });
  const [generatingPdfs, setGeneratingPdfs] = useState(false);
  const lastGeneratedHashRef = useRef<string | null>(null);
  const { user } = useAuth();

  // Consentimiento obligatorio entre el paso 2 y el 3.
  const [showConsent, setShowConsent] = useState(false);
  // La aceptación vale para ESTA matrícula: cada año (cada matrícula) se vuelve a pedir.
  const consentAccepted =
    formData?.privacy_consent_version === CONSENT_VERSION &&
    Boolean(formData?.privacy_consent_accepted_at) &&
    formData?.privacy_consent_enrollment_id ===
      enrollmentInfo?.actual_enrollment?.id;

  const nextStep = () => setCurrentStep((prev) => prev + 1);
  const prevStep = () => setCurrentStep((prev) => prev - 1);

  const updateFormData = (data: any) => {
    setFormData((prev: any) => ({ ...prev, ...data }));
  };

  const updateUploadedFiles = (files: any) => {
    setUploadedFiles((prev: any) => ({ ...prev, ...files }));
  };

  const base64ToUint8Array = (b64: string) =>
    Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

  const handleStep3Next = async () => {
    const enrollmentId = enrollmentInfo?.actual_enrollment?.id;
    if (!enrollmentId) return;

    // Las fotos del paso 3 se suben ahora: la hoja de matrícula lleva la foto del estudiante y
    // se genera al pedir la firma en el paso 4.
    setGeneratingPdfs(true);
    const photoError = await uploadPendingPhotos(enrollmentId, uploadedFiles);
    setGeneratingPdfs(false);
    if (photoError) {
      showToast(photoError, "error");
      return;
    }

    const currentHash = JSON.stringify(formData, Object.keys(formData).sort());
    if (
      lastGeneratedHashRef.current === currentHash &&
      unsignedPdfs.contrato !== null
    ) {
      nextStep();
      return;
    }

    setGeneratingPdfs(true);
    try {
      const res = await apiFetch(
        API_ENDPOINTS.enrollmentGenerateUnsigned(enrollmentId),
        {
          method: "POST",
          body: JSON.stringify({ student_data: normalizeStudentData(formData) }),
        },
      );
      if (!res.ok) throw new Error("Error generando PDFs");
      const data = await res.json();
      setUnsignedPdfs({
        contrato: base64ToUint8Array(data.contrato),
        pagare: base64ToUint8Array(data.pagare),
        hoja_matricula: base64ToUint8Array(data.hoja_matricula),
        signers: data.signers,
        signatureFields: data.signatureFields,
      });
      setSignedPdfs({ contrato: null, pagare: null, hoja_matricula: null });
      lastGeneratedHashRef.current = currentHash;
      nextStep();
    } catch (e) {
      console.error("Error generando PDFs sin firma:", e);
    } finally {
      setGeneratingPdfs(false);
    }
  };

  // Load eligibility on mount (before OTP)
  useEffect(() => {
    const loadEligibility = async () => {
      setLoadingEligibility(true);
      try {
        const response = await fetch(apiUrl(API_ENDPOINTS.enrollments), {
          credentials: "include",
        });

        if (response.ok) {
          const data = await response.json();
          setEnrollmentInfo(data);
        }
      } catch (error) {
        console.error("Error loading eligibility:", error);
      } finally {
        setLoadingEligibility(false);
      }
    };

    loadEligibility();
  }, []);

  // Use eligibility logic from backend
  const canEnroll = enrollmentInfo?.eligibility?.can_enroll ?? true;
  const eligibilityMessage = enrollmentInfo?.eligibility?.message ?? "";
  const enrollmentStatus = enrollmentInfo?.actual_enrollment?.status;

  const legacyStep4 = (
      <Suspense
        fallback={
          <div className="flex items-center justify-center h-48">
            <span className="loading loading-spinner loading-lg text-primary" />
          </div>
        }
      >
        <Step4Documents
          next={nextStep}
          back={prevStep}
          data={formData}
          update={updateFormData}
          uploadedFiles={uploadedFiles}
          updateUploadedFiles={updateUploadedFiles}
          enrollmentInfo={enrollmentInfo}
          preloadedDocuments={documents}
          unsignedPdfs={unsignedPdfs}
          signedPdfs={signedPdfs}
          setSignedPdfs={setSignedPdfs}
        />
      </Suspense>
  );

  return (
    <div className="container mx-auto p-6">
      <ToastMessage toast={toast} />
      {/* Loading overlay while generating PDFs */}
      {generatingPdfs && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center">
          <span className="loading loading-spinner loading-lg text-primary" />
        </div>
      )}
      <div className="max-w-4xl mx-auto">
        {/* Show loading spinner while checking eligibility */}
        {loadingEligibility ? (
          <div className="bg-white rounded-lg shadow-lg p-12 flex flex-col items-center justify-center">
            <span className="loading loading-spinner loading-lg text-primary"></span>
            <p className="mt-4 text-gray-600">Verificando elegibilidad...</p>
          </div>
        ) : (
          <>
            {/* Show eligibility message if user cannot enroll */}
            {enrollmentInfo && !canEnroll && eligibilityMessage ? (
              <EnrollmentBlockedMessage
                message={eligibilityMessage}
                targetYear={
                  enrollmentInfo.suggested_enrollment?.academic_year ||
                  new Date().getFullYear()
                }
                existingEnrollment={
                  enrollmentInfo.actual_enrollment
                    ? {
                        grade: enrollmentInfo.actual_enrollment.grade,
                        status: enrollmentInfo.actual_enrollment.status,
                      }
                    : undefined
                }
              />
            ) : (
              <>
                {/* Progress Steps */}
                <ul className="steps steps-horizontal w-full mb-8">
                  <li
                    className={`step ${currentStep >= 1 ? "step-primary" : ""}`}
                  >
                    Verificación
                  </li>
                  <li
                    className={`step ${currentStep >= 2 ? "step-primary" : ""}`}
                  >
                    Grado
                  </li>
                  <li
                    className={`step ${currentStep >= 3 ? "step-primary" : ""}`}
                  >
                    Datos
                  </li>
                  <li
                    className={`step ${currentStep >= 4 ? "step-primary" : ""}`}
                  >
                    Firmas
                  </li>
                  <li
                    className={`step ${currentStep >= 5 ? "step-primary" : ""}`}
                  >
                    Documentos
                  </li>
                  <li
                    className={`step ${currentStep >= 6 ? "step-primary" : ""}`}
                  >
                    Confirmación
                  </li>
                </ul>

                {/* Step Content */}
                <div className="bg-white rounded-lg shadow-lg p-6">
                  {currentStep === 1 && (
                    <Step1Verification
                      next={nextStep}
                      userEmail={user?.email}
                      onEnrollmentInfoLoaded={setEnrollmentInfo}
                      onDocumentsLoaded={setDocuments}
                    />
                  )}

                  {currentStep === 2 && enrollmentInfo && (
                    showConsent ? (
                      <PrivacyConsentStep
                        onBack={() => setShowConsent(false)}
                        onAccept={() => {
                          updateFormData({
                            privacy_consent_version: CONSENT_VERSION,
                            privacy_consent_enrollment_id:
                              enrollmentInfo?.actual_enrollment?.id ?? null,
                            privacy_consent_accepted_at: new Date().toISOString(),
                          });
                          setShowConsent(false);
                          nextStep();
                        }}
                      />
                    ) : (
                      <Step2GradeSelection
                        next={consentAccepted ? nextStep : () => setShowConsent(true)}
                        back={prevStep}
                        enrollmentInfo={enrollmentInfo}
                      />
                    )
                  )}

                  {currentStep === 3 && enrollmentInfo && (
                    <Step3StudentData
                      next={handleStep3Next}
                      back={prevStep}
                      data={formData}
                      update={updateFormData}
                      uploadedFiles={uploadedFiles}
                      updateUploadedFiles={updateUploadedFiles}
                      enrollmentInfo={enrollmentInfo}
                      enrollmentId={
                        enrollmentInfo.actual_enrollment?.id ?? null
                      }
                      preloadedDocuments={documents}
                    />
                  )}

                  {currentStep === 4 && enrollmentInfo && (
                    ESIGN_ENABLED && enrollmentInfo.actual_enrollment?.id ? (
                      <Step4Esign
                        enrollmentId={enrollmentInfo.actual_enrollment.id}
                        next={nextStep}
                        back={prevStep}
                        unsignedPdfs={unsignedPdfs}
                        fallback={legacyStep4}
                      />
                    ) : (
                      legacyStep4
                    )
                  )}

                  {currentStep === 5 && enrollmentInfo && (
                    <Step5Documents
                      next={nextStep}
                      back={prevStep}
                      data={formData}
                      update={updateFormData}
                      uploadedFiles={uploadedFiles}
                      updateUploadedFiles={updateUploadedFiles}
                      enrollmentInfo={enrollmentInfo}
                      preloadedDocuments={documents}
                    />
                  )}

                  {currentStep === 6 && enrollmentInfo && (
                    <Step6Confirmation
                      back={prevStep}
                      data={formData}
                      uploadedFiles={uploadedFiles}
                      enrollmentInfo={enrollmentInfo}
                      preloadedDocuments={documents}
                    />
                  )}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
};
