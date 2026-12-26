// Lo que hace depende de la palabra que recibe. Lo usa packages/sim/src/esp32.test.ts.
volatile int cero = 0;

void setup() {
  Serial.begin(115200);
  pinMode(33, OUTPUT);
  digitalWrite(33, HIGH);
  pinMode(4, INPUT_PULLUP);
  Serial.println("listo");
}

void loop() {
  if (!Serial.available()) return;
  String orden = Serial.readStringUntil('\n');
  if (orden == "cero") Serial.println(10 / cero);
  else if (orden == "memoria") *(volatile int *)4 = 1;
  else if (orden == "reinicio") ESP.restart();
  else if (orden == "boton") Serial.println(digitalRead(4));
  else if (orden == "voltaje") Serial.println(analogReadMilliVolts(34));
  else if (orden == "pregunta") Serial.print("Nombre: ");
  else Serial.println("eco: " + orden);
}
