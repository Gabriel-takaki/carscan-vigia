# CarScan — resumo para conversa técnica

O CarScan é um experimento independente de monitoramento de condição de veículos. O objetivo é investigar se observações OBD2, áudio e, futuramente, vibração podem ser organizadas em séries comparáveis para reconhecer mudanças e orientar inspeções preventivas. A referência é o próprio veículo em condições semelhantes, não apenas um código de falha consultado em um catálogo.

## Evidência de implementação (v0.3)

A [POC para iPhone](../apps/mobile/README.md) acrescenta garagem local, tutorial 3D, simulações isoladas, aquisição Bluetooth LE, acompanhamento de manutenção e comparação entre leituras. A versão 0.3.0 foi assinada e instalada em um iPhone 17 Pro. O teste físico com o ELM327 continua pendente.

O projeto reúne uma aplicação web minimalista, API em Python/FastAPI, persistência das amostras por veículo e sessão, leitura de códigos registrados, decodificadores OBD2 genéricos em modo somente leitura, regras determinísticas com evidências, exportação de relatórios, histórico de intervenções e testes automatizados. Existe um utilitário opcional de aquisição ELM por Wi-Fi/TCP que ainda não foi validado em um veículo real.

## Limites documentados

O aplicativo demonstra três cenários **sintéticos**. A versão para iPhone permite gravar o som durante a leitura OBD2 e reproduzi-lo no histórico. A coleta física conjunta com o ELM Bluetooth do laboratório ainda depende de teste de compatibilidade. Análise acústica, vibração, diagnóstico multi-ECU, previsão de falha e validação por oficina continuam pendentes. Não há participação, endosso nem qualquer integração com a Tractian.

## O problema técnico interessante

A questão não é construir mais um scanner universal: é criar uma pipeline em que o dado coletado mantém contexto operacional e origem; a inferência é reproduzível; o alerta tem limitação explícita; e o resultado da intervenção volta como evidência. O próximo marco é demonstrar essa pipeline com dados reais e repetidos, medindo perdas, variabilidade e falsos positivos.

## 35 segundos de apresentação

"Estou construindo o CarScan como um laboratório pessoal de condition monitoring para veículos. Separei o projeto em aquisição, normalização, evidências e histórico de intervenção. Já tenho uma API persistente, parser OBD2 somente leitura, testes e um front que mostra séries e o racional dos alertas. Os dados da demo ainda são sintéticos, de propósito: a próxima etapa é comprovar que a aquisição é reproduzível com um ELM real, incluindo áudio e depois vibração. O que me interessa é o desafio de transformar sinais físicos em decisões auditáveis, sem deixar um modelo inventar diagnósticos." 
