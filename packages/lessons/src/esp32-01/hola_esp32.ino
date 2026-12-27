const int LUZ = 2;

void setup() {
  pinMode(LUZ, OUTPUT);
  Serial.begin(115200);
  Serial.println("Hola, soy tu placa");
}

void loop() {
  digitalWrite(LUZ, HIGH);
  delay(500);
  digitalWrite(LUZ, LOW);
  delay(500);
}
