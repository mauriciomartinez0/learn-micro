const int LED = 13;

void setup() {
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  digitalWrite(LED, HIGH);
  Serial.println("LED encendido");
  delay(1000);
  digitalWrite(LED, LOW);
  Serial.println("LED apagado");
  delay(1000);
}
