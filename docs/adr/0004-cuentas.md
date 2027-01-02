# ADR 0004: servidor de cuentas (versión 2)

Fecha: 2027-01-02. Estado: **propuesto por Claude, en construcción y sin publicar**. Código: `apps/classroom`.

## Qué hace
Guarda clases, apodos y avance por lección, para seguir en otro computador y para que el profesor vea cómo va su clase. La página sin cuenta sigue igual: entrar a una clase es opcional.

## Decisiones
1. **SQLite incluido en Node (`node:sqlite`), sin base de datos aparte.** Un solo servicio con un disco. Puede dormirse como los compiladores, cosa que una base aparte no haría, y para unas cuantas clases sobra. Node lo marca como «release candidate» (1.2). A cambio, corre una sola copia del servicio y al publicar se corta unos segundos. Si algún día hacen falta varias copias, se pasa a Postgres: todas las consultas están en `store.ts`.
2. **Sin dependencias nuevas.** Servidor y cifrado de Node, igual que `apps/compiler`.
3. **El estudiante entra con código de clase, apodo y PIN de cuatro números.** No se piden nombre, correo ni edad. El apodo rechaza correos y números largos (documento, teléfono).
4. **El PIN** se guarda con scrypt, sal y una clave que vive fuera de la base (`PEPPER`). Sin esa clave, una copia de la base no permite probar los 10 000 posibles; si se pierde, hay que restablecer todos los PIN.
5. **Fallar hace esperar, no bloquea:** tres intentos libres y luego 30 s, 1, 2, 4, 8 y como mucho 15 minutos. El fallo se anota antes de comprobar, así que lanzar muchos a la vez no sirve.
6. **Restablecer:** el profesor recibe un código temporal que se ve una vez, vale un día y se gasta al usarlo. El PIN viejo deja de servir enseguida y se cierran las sesiones abiertas.
7. **Sesiones** en una cookie que el código de la página no puede leer. La del estudiante dura 12 horas y se va al cerrar el navegador, porque en el colegio se comparten equipos; la del profesor, 7 días.
8. **Avance por lección**, no un archivo entero: dos computadores no se pisan salvo en la misma lección, donde gana lo último. Una lección terminada no se destermina.
9. **Borrar es borrar:** una clase se lleva a sus estudiantes y su avance, y se sobrescriben en el disco. No hay borrado automático (decisión del usuario).
10. **El profesor entra solo con Google** (`google.ts`). El diseño trae también un enlace por correo, que necesita un servicio de correo y un dominio propio: queda para después. Entran únicamente los correos de la lista `TEACHERS`; sin lista, nadie. Se guardan su nombre, su correo y el número de su cuenta de Google, que es lo que lo identifica. Siempre se pregunta con cuál cuenta entrar, por los equipos compartidos.
11. **Dos cookies, una por papel** (`aula` y `aula_profe`): el profesor puede probar como estudiante en el mismo navegador. Cada dirección mira solo la suya.
12. **Guardar, entregar y salir dicen de quién es la pestaña** (`me`). En un computador compartido, la pestaña de quien estaba antes no escribe en la cuenta de quien entró después.
13. **Intentos:** cada vez que toca «Ejecutar», hasta terminar la lección, con los errores de conexión que había. **Necesita ayuda** quien lleva 3 o más sin terminar (`lessons/src/tries.ts`, una sola regla para la página y el servidor).
14. **Asignar solo resalta;** la fecha es un recordatorio. **Entregar** guarda una copia del circuito y del código: lo que pruebe después no cambia lo que ve el profesor. Volver a entregar reemplaza la copia y borra el comentario anterior.
15. **La nota privada** del profesor sobre un estudiante no le llega nunca al estudiante, y se borra con él.
16. **La página se puede publicar sin el servidor.** Solo muestra las clases si se compila con `AULA=1` (en `npm run dev`, siempre). Sin eso, no las nombra ni pide nada.
17. **Una copia al día, hecha por el propio servidor**, en la carpeta `copias` junto a la base; guarda las seis últimas y una más antes de cambiar la forma de la base. Railway solo ofrece copias en su plan Pro (US$20 al mes) y el proyecto está en el Hobby. Sirven si la base se daña o una versión nueva la estropea; **no si se pierde el disco**. Al borrar una clase o un estudiante se borran también de las copias. Para volver a una: detener el servicio y ponerla en el lugar de la base.

## Direcciones (`/api/aula/…`)
| Quién | Qué |
|---|---|
| Sin sesión | `clase`, `unirme`, `entrar`, `renovar` (PIN nuevo con el código temporal), `profe/google` (ida) y `profe/vuelta` |
| Estudiante | `yo` (quién es, su avance, lo asignado y lo entregado), `avance/<lección>`, `entregas/<lección>`, `salir` |
| Profesor | `profe/yo`, `profe/salir`, `clases`, `clases/<id>`, `clases/<id>/asignadas`, `clases/<id>/entregas`, `estudiantes/<id>` (también la nota privada), `estudiantes/<id>/pin`, `estudiantes/<id>/entregas/<lección>` |

## Medido (2027-01-02, en este equipo, con un solo procesador)
Cuarenta estudiantes que se unen en el mismo instante: el último entra a los 3,5 s (casi todo es el cifrado del PIN). Cuarenta que guardan a la vez: 0,1 s. Memoria: 108 MB, contando el programa que hacía las peticiones.

## Falta
- Crear la credencial de Google del proyecto (la hace el usuario en su cuenta) y poner en el servidor `ORIGIN`, `GOOGLE_ID`, `GOOGLE_SECRET` y `TEACHERS`. Hasta ahora solo se ha probado con un Google de mentira.
- Encender las clases en la página: `AULA=1` en el servicio `learn-micro` de Railway.
- Comprobar en Railway que el servicio se duerme aunque tenga disco.
- Antes de usarlo con menores: permiso del colegio y las familias, y un texto claro de qué se guarda.
