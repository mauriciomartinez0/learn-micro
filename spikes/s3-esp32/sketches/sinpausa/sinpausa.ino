// El peor caso para la velocidad: nunca descansa (sin delay).
const int LED = 23, BOTON = 4;
unsigned long antes = 0, vueltas = 0;
bool encendido = false;

void setup() {
  pinMode(LED, OUTPUT);
  pinMode(BOTON, INPUT_PULLUP);
  Serial.begin(115200);
}

void loop() {
  vueltas++;
  if (digitalRead(BOTON) == LOW) encendido = true;
  if (millis() - antes >= 500) {
    antes += 500;
    encendido = !encendido;
    digitalWrite(LED, encendido);
    Serial.println(vueltas);
  }
}
