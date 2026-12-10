// components/consent/privacyConsentContent.tsx
// TEXTO EDITABLE del consentimiento previo al diligenciamiento de la matrícula.
// Cambia el contenido aquí; el componente `PrivacyConsentStep` no necesita tocarse.
// Si el texto cambia de fondo, sube CONSENT_VERSION: se volverá a pedir la aceptación.

export const CONSENT_VERSION = 2;
export const INSTITUTION_NAME = "GIMNASIO EL PARAÍSO S.A.S.";
export const CONSENT_TITLE = "AUTORIZACIÓN PARA EL TRATAMIENTO DE DATOS PERSONALES";
export const CONSENT_CHECKBOX_LABEL =
  "He leído, acepto y autorizo el tratamiento de mis datos personales y los del estudiante en los términos aquí descritos.";

export const PrivacyConsentContent = () => {
  return (
    <div className="space-y-4 text-sm text-gray-700">
      <p className="text-justify">
        <strong>{INSTITUTION_NAME} (GIMPA)</strong>, NIT 901.443.907, es el
        responsable del tratamiento de los datos personales del estudiante, de sus
        padres y de sus acudientes, de acuerdo con la Ley 1581 de 2012, el Decreto
        1074 de 2015 y su Política de Tratamiento de Datos Personales, publicada en
        www.gimpa.edu.co.
      </p>
      <p className="text-justify">
        GIMPA usará estos datos para los procesos de admisión, inscripción y
        matrícula, para prestar el servicio educativo, para aplicar la metodología
        GIMPA AVANZA, para la gestión académica, administrativa y financiera y para
        cumplir obligaciones legales. Los datos de los menores de edad se tratan
        siempre en función de su interés superior.
      </p>
      <p className="text-justify">
        Al aceptar, usted autoriza de manera expresa que sus datos y los del
        estudiante se transfieran y transmitan fuera de Colombia. Esto incluye a
        Estados Unidos y a proveedores que procesan información a nivel global. Esos
        proveedores sostienen la plataforma GIMPA AVANZA y los servicios tecnológicos
        de la institución, y deben proteger los datos según la ley colombiana.
      </p>
      <p className="text-justify">
        Los datos sensibles, como salud, diagnósticos, discapacidad y datos
        biométricos, y el uso de imagen del estudiante no quedan cubiertos por esta
        aceptación. Sus autorizaciones son facultativas y se otorgan por separado en
        el contrato de prestación de servicios educativos.
      </p>
      <p className="text-justify">
        Usted puede conocer, actualizar, rectificar y suprimir sus datos, y revocar
        esta autorización cuando no exista un deber legal o contractual de
        conservarlos. Para hacerlo, escriba a pqrs@gimpa.edu.co.
      </p>
    </div>
  );
};
