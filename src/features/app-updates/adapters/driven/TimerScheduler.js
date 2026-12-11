// Adaptador (processo principal): agendamento com os timers do Node.
// `unref` para que um timer pendente nunca segure o app aberto.

/** @implements {import('../../application/ports.js').Scheduler} */
export class TimerScheduler {
  after(delayMs, task) {
    setTimeout(task, delayMs).unref?.();
  }

  every(intervalMs, task) {
    setInterval(task, intervalMs).unref?.();
  }
}
