// Una pieza de cada tipo: botón en 4, perilla en 34, LED con PWM en 23, HC-SR04 en 5 y 18, y servo en 13.
// Lo usa packages/sim/src/harness.test.ts.
void setup() {
  pinMode(4, INPUT_PULLUP);
  pinMode(5, OUTPUT);
  pinMode(18, INPUT);
  ledcAttach(13, 50, 14);
  Serial.begin(115200);
}

void loop() {
  int perilla = analogRead(34);
  digitalWrite(5, LOW);
  delayMicroseconds(2);
  digitalWrite(5, HIGH);
  delayMicroseconds(10);
  digitalWrite(5, LOW);
  long us = pulseIn(18, HIGH, 30000);
  // De 544 a 2400 µs, en un periodo de 20 000 µs con 14 bits.
  ledcWrite(13, map(perilla, 0, 4095, 544, 2400) * 16384 / 20000);
  analogWrite(23, perilla / 16);
  Serial.printf("%d %d %ld\n", digitalRead(4), perilla, us / 58);
  delay(20);
}
