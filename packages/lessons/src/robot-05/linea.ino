// Motor izquierdo: IN1 e IN2. Motor derecho: IN3 e IN4.
const int IN1 = 7;
const int IN2 = 6;
const int IN3 = 5;
const int IN4 = 4;

// Los sensores de línea, bajo la punta del carro.
const int IZQUIERDO = 12;
const int DERECHO = 11;

void setup() {
  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
  pinMode(IN3, OUTPUT);
  pinMode(IN4, OUTPUT);
  pinMode(IZQUIERDO, INPUT);
  pinMode(DERECHO, INPUT);
  delay(1000);
}

void loop() {
  // HIGH: ve negro. LOW: ve blanco.
  bool izquierdo = digitalRead(IZQUIERDO);
  bool derecho = digitalRead(DERECHO);

  if (izquierdo && derecho) {
    parar();
  } else if (izquierdo) {
    girarIzquierda();
  } else if (derecho) {
    girarDerecha();
  } else {
    avanzar();
  }
}

// La línea va entre los dos sensores.
void avanzar() {
  mover(HIGH, LOW, HIGH, LOW);
}

// Solo anda la rueda derecha.
void girarIzquierda() {
  mover(LOW, LOW, HIGH, LOW);
}

// Solo anda la rueda izquierda.
void girarDerecha() {
  mover(HIGH, LOW, LOW, LOW);
}

void parar() {
  mover(LOW, LOW, LOW, LOW);
}

void mover(int a, int b, int c, int d) {
  digitalWrite(IN1, a);
  digitalWrite(IN2, b);
  digitalWrite(IN3, c);
  digitalWrite(IN4, d);
}
