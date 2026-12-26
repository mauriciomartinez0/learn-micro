const int BOTON = 2;
const int LED = 13;
int antes = HIGH;

void setup() {
  pinMode(BOTON, INPUT_PULLUP);
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int ahora = digitalRead(BOTON);
  if (ahora == LOW) {
    digitalWrite(LED, HIGH);
  } else {
    digitalWrite(LED, LOW);
  }
  if (ahora != antes) {
    Serial.println(ahora == LOW ? "Pulsado" : "Suelto");
    antes = ahora;
  }
  delay(20);
}
