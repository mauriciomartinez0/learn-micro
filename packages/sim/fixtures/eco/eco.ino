void setup() {
  Serial.begin(9600);
}

void loop() {
  if (Serial.available()) {
    String texto = Serial.readStringUntil('\n');
    Serial.println("eco: " + texto);
  }
}
