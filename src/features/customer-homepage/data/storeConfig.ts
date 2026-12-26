/**
 * Datos de la ferretería y de la cuenta destino. ÚNICO lugar donde cambiarlos.
 * Todo lo que aparece aquí es de DEMOSTRACIÓN hasta que se entreguen los datos reales.
 *
 * QR real: copiar la imagen en `frontend/public/images/qr-cuenta.png`, apuntar
 * `qrImageSrc` a '/images/qr-cuenta.png' y cambiar `isDemo` a false.
 */
export const storeConfig = {
  slogan: 'Hecho para quienes hacen',
  address: 'Calle 00 # 00-00, Bogotá (dirección de demostración)',
  phone: '300 000 0000 (demostración)',
  history: 'Texto de demostración: una ferretería de barrio que acompaña a maestros, talleres y familias en sus proyectos.',
  photos: [
    { src: '/images/store/fachada-demo.svg', alt: 'Ilustración de demostración de la fachada de la ferretería' },
    { src: '/images/store/pasillo-demo.svg', alt: 'Ilustración de demostración de los estantes de herramientas' },
    { src: '/images/store/mostrador-demo.svg', alt: 'Ilustración de demostración del mostrador de atención' },
  ],
  account: {
    isDemo: true,
    bank: 'Banco de demostración',
    accountType: 'Cuenta de ahorros',
    accountNumber: '000-000000-00',
    holder: 'Ferro (titular de demostración)',
    qrImageSrc: '/images/qr-demostracion.svg',
  },
} as const;
