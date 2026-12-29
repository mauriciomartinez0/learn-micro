// Corre una sola vez, al construir la imagen. Así el servicio arranca en un segundo aunque tenga poco procesador.
import { prepare } from './compile.ts';

await prepare();
