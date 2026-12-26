// Lo que usarán las demás lecciones: botón, PWM, analógico y pulsos (HC-SR04).
const int BOTON = 4, PWM = 18, POT = 34, TRIG = 5, ECO = 19;

void setup() {
  Serial.begin(115200);
  pinMode(BOTON, INPUT_PULLUP);
  pinMode(TRIG, OUTPUT);
  pinMode(ECO, INPUT);
  analogWrite(PWM, 64);
}

void loop() {
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  long us = pulseIn(ECO, HIGH, 30000);
  Serial.printf("boton=%d pot=%d us=%ld\n", digitalRead(BOTON), analogRead(POT), us);
  if (Serial.available()) Serial.println("recibido: " + Serial.readStringUntil('\n'));
  delay(100);
}
