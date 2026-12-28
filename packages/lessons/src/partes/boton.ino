const int BOTON = 2;

void setup() {
  pinMode(BOTON, INPUT_PULLUP);
  Serial.begin(9600);
}

void loop() {
  if (digitalRead(BOTON) == LOW) {
    Serial.println("Pulsado");
  } else {
    Serial.println("Suelto");
  }
  delay(200);
}
