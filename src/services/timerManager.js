export function createTimerManager(clock = globalThis) {
    let active;

    function stop() {
        if (!active) return;
        clock.clearInterval(active.handle);
        active = undefined;
    }

    function start(seconds, onTick, onExpire) {
        stop();
        const countdown = {remaining: seconds};
        active = countdown;
        countdown.handle = clock.setInterval(() => {
            if (active !== countdown) return;
            countdown.remaining--;
            onTick(countdown.remaining);
            if (active === countdown && countdown.remaining === 0) {
                stop();
                onExpire();
            }
        }, 1000);
    }

    return {start, stop};
}
