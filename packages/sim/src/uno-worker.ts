import { serve } from './serve.ts';
import { Uno } from './uno.ts';

serve('uno', (hex) => new Uno(hex));
