# CarScan — resumo para conversa técnica

O CarScan é um experimento independente de monitoramento de condição de veículos. O objetivo é investigar se observações OBD2, áudio e, futuramente, vibração podem ser organizadas em séries comparáveis para reconhecer mudanças e orientar inspeções preventivas. A referência é o próprio veículo em condições semelhantes, não apenas um código de falha consultado em um catálogo.

## Evidência de implementação

A [POC para iPhone](../apps/mobile/README.md) acrescenta garagem local, tutorial 3D, simulações isoladas, aquisição Bluetooth LE, acompanhamento de manutenção e comparação entre leituras. Em 29/12/2026, o VIGIA 0.4.0 registrou a [primeira leitura real de um Polo 2026](validacoes/2026-12-29-polo/). O iPhone 17 Pro recebeu os seis sinais em todas as 16 rodadas e salvou 19,74 segundos de áudio no mesmo check-up.

O projeto reúne uma aplicação web minimalista, API em Python/FastAPI, persistência das amostras por veículo e sessão, leitura de códigos registrados, decodificadores OBD2 genéricos em modo somente leitura, regras determinísticas com evidências, exportação de relatórios, histórico de intervenções e testes automatizados. Existe um utilitário opcional de aquisição ELM por Wi-Fi/TCP que ainda não foi validado em um veículo real.

## Limites documentados

O aplicativo separa a leitura real dos três cenários **sintéticos**. A primeira sessão ficou parcial porque o regime do motor não foi confirmado. O estado do ar-condicionado também ficou sem registro. Ainda falta avaliar a qualidade do áudio, repetir o teste em condições comparáveis e validar a análise acústica em oficina. O projeto ainda não cobre vibração, diagnóstico multi-ECU ou previsão de falhas. Não há participação, endosso nem qualquer integração com a Tractian.

## O problema técnico interessante

Cada leitura precisa preservar a origem dos dados e as condições em que foram obtidos. O próximo marco é medir a variação entre coletas reais em dias distintos. Os resultados das inspeções em oficina ajudarão a avaliar os alertas e identificar falsos positivos.

## 35 segundos de apresentação

"O CarScan acompanha as mudanças no funcionamento do mesmo carro ao longo do tempo. No primeiro teste com um Polo, o iPhone recebeu 96 valores da central e gravou quase 20 segundos de áudio. O aplicativo guardou tudo no mesmo check-up. Faltou registrar a condição do motor, então a sessão ficou fora da comparação de tendências. Agora quero repetir o teste em condições conhecidas e medir quanto os sinais variam de um dia para o outro."
