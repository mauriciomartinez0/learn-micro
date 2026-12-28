// Motor izquierdo: IN1 e IN2. Motor derecho: IN3 e IN4.
const int IN1 = 7;
const int IN2 = 6;
const int IN3 = 5;
const int IN4 = 4;
const int TRIG = 12;
const int ECHO = 11;

// A menos de estos centímetros, el carro gira.
const int CERCA = 25;

void setup() {
  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
  pinMode(IN3, OUTPUT);
  pinMode(IN4, OUTPUT);
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  Serial.begin(9600);
  delay(1000);
}

void loop() {
  float cm = medir();
  Serial.println(cm);
  if (cm > 0 && cm < CERCA) {
    parar();
    girar(500);
  } else {
    avanzar();
  }
  delay(50);
}

// Devuelve a cuántos centímetros está lo que hay delante.
float medir() {
  digitalWrite(TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  long us = pulseIn(ECHO, HIGH);
  return us / 58.0;
}

// Las dos ruedas hacia adelante, hasta nueva orden.
void avanzar() {
  mover(HIGH, LOW, HIGH, LOW);
}

// A la derecha: la rueda izquierda va adelante y la otra, atrás.
void girar(int tiempo) {
  mover(HIGH, LOW, LOW, HIGH);
  delay(tiempo);
  parar();
}

void parar() {
  mover(LOW, LOW, LOW, LOW);
  delay(300);
}

void mover(int a, int b, int c, int d) {
  digitalWrite(IN1, a);
  digitalWrite(IN2, b);
  digitalWrite(IN3, c);
  digitalWrite(IN4, d);
}
