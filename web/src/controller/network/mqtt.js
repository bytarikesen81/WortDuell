import { activeLanguageMode } from '../../localization/language-modes.js';
import { loadExternalScript } from "./loader.js";
import { getPresenceTopic } from "./presence.js";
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
        let topic = getPresenceTopic();
        const getWill = () => ({ topic, payload: JSON.stringify(serializePresence({
            id: this.id, isLeaving: 1, languagePair: activeLanguageMode
        })), qos: 0 });
        const client = mqtt.connect(brokerUrl, {
            clientId: "wd" + brokerIndex + this.id,
            clean: true,
            connectTimeout: 9000,
            reconnectPeriod: 2500,
            will: getWill()
        });
        const subscribe = () => client.subscribe(topic, () => {
            this.publishPresence({ isHello: 1 });
            this.updateControls();
        });
        client.switchPresenceTopic = () => {
            const previous = topic;
            topic = getPresenceTopic();
            if (client.options) client.options.will = getWill();
            if (client.connected) {
                client.unsubscribe(previous);
                subscribe();
            }
        };
        client.on("connect", () => {
            subscribe();
            for (const address of messageRelay.addresses)
                client.subscribe(RELAY_TOPIC_PREFIX + address, { qos: 1 });
        });
        client.on("message", (address, payload) => address === topic ? this.handlePresenceMessage(payload) : messageRelay.handleRelayMessage(address, payload, client));
        client.on("error", () => { });
        client.on("close", () => this.updateControls());
        this.clients.push(client);
    });
}
export { connectBrokers };
