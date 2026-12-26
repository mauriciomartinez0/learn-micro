// Interrupción en un botón, servo por LEDC y exactitud de los tiempos cortos.
volatile int pulsos = 0;
void IRAM_ATTR contar() { pulsos++; }

void setup() {
  Serial.begin(115200);
  pinMode(27, INPUT_PULLUP);
  pinMode(13, INPUT_PULLDOWN);
  attachInterrupt(27, contar, FALLING);
  ledcAttach(18, 50, 14);
  ledcWrite(18, 1229);  // 1,5 ms de 20 ms: servo a 90 grados
}

void loop() {
  unsigned long t = micros();
  delayMicroseconds(500);
  t = micros() - t;
  Serial.printf("pulsos=%d us=%lu abajo=%d\n", pulsos, t, digitalRead(13));
  delay(50);
}
