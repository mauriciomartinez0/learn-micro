//! Placa `learn`: un DevKit con los pines libres y un HC-SR04 opcional, para Learn Micro.
//! El sensor vive aquí y no en JavaScript porque su eco se mide en microsegundos.
use esp_soc::board::BoardEdge;
use std::sync::atomic::{AtomicU32, Ordering::Relaxed};

/// Pines del sensor y duración del eco; los escribe `lm_hcsr04`. `NONE` = sin sensor.
pub static TRIG: AtomicU32 = AtomicU32::new(NONE);
pub static ECHO: AtomicU32 = AtomicU32::new(NONE);
pub static ECHO_US: AtomicU32 = AtomicU32::new(0);
pub const NONE: u32 = 255;

const US: u64 = 240;
/// Entre el fin del disparo y la subida del eco: el módulo emite antes sus 8 ciclos de 40 kHz.
const DELAY_US: u64 = 460;

#[derive(Default)]
pub struct Learn { since: Option<u64>, pending: Vec<BoardEdge>, due: Vec<BoardEdge> }

impl esp_soc::BoardModel for Learn {
    fn name(&self) -> &'static str { "learn" }
    fn gpio_output_at(&mut self, cycle: u64, changes: &[(u8, bool)], _enabled: u64, _output: u64) {
        let (trig, echo) = (TRIG.load(Relaxed), ECHO.load(Relaxed));
        for &(pin, level) in changes {
            if u32::from(pin) != trig || echo == NONE { continue; }
            if level { self.since.get_or_insert(cycle); continue; }
            let long_enough = self.since.take().is_some_and(|t| cycle - t >= 10 * US - US / 2);
            if !long_enough || !self.pending.is_empty() { continue; }
            let up = cycle + DELAY_US * US;
            let down = up + u64::from(ECHO_US.load(Relaxed)) * US;
            self.pending = vec![BoardEdge { cycle: up, pin: echo as u8, level: true }, BoardEdge { cycle: down, pin: echo as u8, level: false }];
        }
    }
    fn next_deadline(&self) -> Option<u64> { self.pending.first().map(|e| e.cycle) }
    fn advance_to(&mut self, cycle: u64) {
        while self.pending.first().is_some_and(|e| e.cycle <= cycle) { self.due.push(self.pending.remove(0)); }
    }
    fn take_edges(&mut self) -> Vec<BoardEdge> { std::mem::take(&mut self.due) }
}
