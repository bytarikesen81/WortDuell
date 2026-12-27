import { loadExternalScript } from "./loader.js";
import { PRESENCE_TOPIC } from "./presence.js";
import { messageRelay, RELAY_TOPIC_PREFIX } from "./relay.js";
import { serializePresence } from './protocol.js';
async function connectBrokers() {
    while (!window.mqtt)
        try {
            await loadExternalScript("mqtt@5.10.1/dist/mqtt.min.js");
        }
        catch (event) {
            await new Promise(result => setTimeout(result, 3000));
        }
    ["wss://broker.emqx.io:8084/mqtt", "wss://broker.hivemq.com:8884/mqtt"].forEach((brokerUrl, brokerIndex) => {
        const client = mqtt.connect(brokerUrl, {
            clientId: "wd" + brokerIndex + this.id,
            clean: true,
            connectTimeout: 9000,
            reconnectPeriod: 2500,
            will: { topic: PRESENCE_TOPIC, payload: JSON.stringify(serializePresence({ id: this.id, isLeaving: 1 })), qos: 0 }
        });
        client.on("connect", () => {
            client.subscribe(PRESENCE_TOPIC, () => {
                this.publishPresence({ isHello: 1 });
                this.updateControls();
            });
            for (const address of messageRelay.addresses)
                client.subscribe(RELAY_TOPIC_PREFIX + address, { qos: 1 });
        });
        client.on("message", (topic, payload) => topic === PRESENCE_TOPIC ? this.handlePresenceMessage(payload) : messageRelay.handleRelayMessage(topic, payload, client));
        client.on("error", () => { });
        client.on("close", () => this.updateControls());
        this.clients.push(client);
    });
}
export { connectBrokers };
