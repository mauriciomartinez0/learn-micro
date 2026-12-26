import { serve } from './serve.ts';
import { Uno } from './uno.ts';

serve((hex) => new Uno(hex));
