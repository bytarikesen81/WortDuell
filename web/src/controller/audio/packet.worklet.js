registerProcessor("paket", class extends AudioWorkletProcessor {
    constructor() {
        super();
        this.packetBuffer = new Float32Array(960);
        this.sampleCount = 0;
    }
    process(index) {
        const value = index[0][0];
        if (value)
            for (let key = 0; key < value.length; key++) {
                this.packetBuffer[this.sampleCount++] = value[key];
                if (this.sampleCount === 960) {
                    this.port.postMessage(this.packetBuffer.slice());
                    this.sampleCount = 0;
                }
            }
        return true;
    }
});
