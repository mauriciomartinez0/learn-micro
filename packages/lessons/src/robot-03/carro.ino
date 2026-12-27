// Motor izquierdo: IN1 e IN2. Motor derecho: IN3 e IN4.
const int IN1 = 7;
const int IN2 = 6;
const int IN3 = 5;
const int IN4 = 4;

void setup() {
  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
  pinMode(IN3, OUTPUT);
  pinMode(IN4, OUTPUT);
  delay(1000);

  // El recorrido. El tiempo va en milisegundos.
  avanzar(3000);
  girar(500);
  avanzar(4000);
  girar(500);
  avanzar(2000);
}

void loop() {
}

// Las dos ruedas hacia adelante.
void avanzar(int tiempo) {
  digitalWrite(IN1, HIGH);
  digitalWrite(IN2, LOW);
  digitalWrite(IN3, HIGH);
  digitalWrite(IN4, LOW);
  delay(tiempo);
  parar();
}

// A la derecha: la rueda izquierda va adelante y la otra, atrás.
void girar(int tiempo) {
  digitalWrite(IN1, HIGH);
  digitalWrite(IN2, LOW);
  digitalWrite(IN3, LOW);
  digitalWrite(IN4, HIGH);
  delay(tiempo);
  parar();
}

void parar() {
  digitalWrite(IN1, LOW);
  digitalWrite(IN2, LOW);
  digitalWrite(IN3, LOW);
  digitalWrite(IN4, LOW);
  delay(300);
}
