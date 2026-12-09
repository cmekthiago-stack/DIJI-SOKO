import { Kafka, logLevel, type KafkaConfig } from 'kafkajs';
import { boolean } from "zod";

export function createKafkaClient(
  clientId: string,
  config: Partial<KafkaConfig> = {}
) {
  const brokers = (process.env.KAFKA_BROKERS || "localhost:9092")
  .split(",")
  .map((broker)=> broker.trim())
  .filter(Boolean);
  if(brokers.length === 0){
    throw new Error("KAFKA_BROKERS are empty")
  }
  return new Kafka({
    clientId,
    brokers, 
    logLevel: logLevel.ERROR,    
    retry : {
      retries : 8
    },
    ...config,       
  });
}










/*A Kafka broker is a single Kafka server instance that:
Stores data (topics → partitions → messages)
Serves clients (producers write messages, consumers read messages)
Handles replication of partitions across other brokers
Broker = one post office building
Topic = a specific mailbox / category of mail
Partition = different shelves inside that mailbox
Producer = people dropping off letters
Consumer = people picking up letters*/