const int ROJO = 13;
const int AMARILLO = 12;
const int VERDE = 11;

void setup() {
  pinMode(ROJO, OUTPUT);
  pinMode(AMARILLO, OUTPUT);
  pinMode(VERDE, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  digitalWrite(ROJO, HIGH);
  Serial.println("Rojo");
  delay(2000);
  digitalWrite(ROJO, LOW);

  digitalWrite(VERDE, HIGH);
  Serial.println("Verde");
  delay(2000);
  digitalWrite(VERDE, LOW);

  digitalWrite(AMARILLO, HIGH);
  Serial.println("Amarillo");
  delay(1000);
  digitalWrite(AMARILLO, LOW);
}
