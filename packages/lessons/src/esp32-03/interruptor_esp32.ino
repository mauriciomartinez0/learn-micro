const int BOTON = 22;
const int LED = 23;
int antes = HIGH;
bool encendido = false;

void setup() {
  pinMode(BOTON, INPUT_PULLUP);
  pinMode(LED, OUTPUT);
  Serial.begin(115200);
}

void loop() {
  int ahora = digitalRead(BOTON);
  if (antes == HIGH && ahora == LOW) {
    encendido = !encendido;
    digitalWrite(LED, encendido);
    Serial.println(encendido ? "Encendido" : "Apagado");
  }
  antes = ahora;
  delay(20);
}
