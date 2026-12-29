# Primeira leitura OBD2 real com áudio no Polo

**29 de dezembro de 2026 · Volkswagen Polo 2026 · VIGIA 0.4.0 (build 2)**

O iPhone recebeu **16 de 16 rodadas** pelo adaptador Bluetooth LE. Cada rodada trouxe os seis sinais previstos, totalizando **96 valores**. O VIGIA salvou a leitura e uma gravação de **19,74 segundos** no mesmo check-up. A velocidade informada pela central foi zero em todas as amostras.

[Ver as 16 amostras em CSV](amostras.csv) · [Código da versão testada](https://github.com/Gabriel-takaki/carscan-vigia/tree/f3fadfaa6092cd454fea758e79c57ba30ce90822/apps/mobile)

![Rotação de 973 a 987 rpm e ajuste de longo prazo constante em −8,59% durante o intervalo da gravação.](leitura.svg)

## O que a central informou

| Sinal | Consulta OBD2 | Mínimo | Máximo | Último |
|---|---|---:|---:|---:|
| Rotação do motor | `010C` | 973 rpm | 987 rpm | 979 rpm |
| Temperatura do líquido de arrefecimento | `0105` | 83 °C | 84 °C | 84 °C |
| Velocidade | `010D` | 0 km/h | 0 km/h | 0 km/h |
| Tensão informada pela central | `0142` | 13,280 V | 13,326 V | 13,287 V |
| Ajuste de combustível de curto prazo, banco 1 (STFT) | `0106` | 0,00% | +0,78% | +0,78% |
| Ajuste de combustível de longo prazo, banco 1 (LTFT) | `0107` | −8,59% | −8,59% | −8,59% |

A consulta de códigos armazenados no modo `03` retornou uma lista vazia (`dtcs = []`). A central respondeu à consulta. A ausência de códigos nessa resposta não atesta a condição mecânica do veículo.

## Por que o aplicativo marcou a sessão como parcial?

O VIGIA registrou **Outro / não sei** para a condição do motor (`regime = other`). A [regra de cobertura](../../../apps/mobile/src/diagnostics/acquisition.ts) exige marcha lenta aquecida para analisar tendências. Essa condição explica o estado `partial`, mesmo com as 16 rodadas completas.

O estado do ar-condicionado ficou sem informação (`acOn = null`). Para [comparar dois check-ups](../../../apps/mobile/src/monitoring/analysis.ts), o VIGIA exige que essa informação seja conhecida e igual nos dois. Mantivemos os dados originais da sessão. Ainda falta obter uma referência comparável em condições documentadas.

## Como verificamos a captura

- Conferimos no iPhone 17 Pro o registro de produção em modo `real`, separado das demonstrações. Verificamos a integridade de uma cópia temporária do SQLite em modo de leitura.
- Confirmamos a existência do M4A associado à sessão, com 284.607 bytes. Os metadados registraram 44,1 kHz, duração de 19,736 s e nenhuma interrupção.
- O iPhone registrou a primeira amostra cerca de 0,435 s após o início do áudio e a última, 18,639 s após o início. O intervalo entre elas foi de 18,204 s. Cada horário corresponde à primeira resposta válida da rodada. As consultas dos seis sinais foram sequenciais.
- O CSV usa `elapsed_ms` em milissegundos a partir da primeira amostra e mantém os valores lidos sem arredondamento adicional. O gráfico usa o início da gravação como zero. Essa correspondência de horários é aproximada.

O registro público omite horários absolutos, identificadores do veículo, da sessão e do aparelho, além da base da garagem e do áudio. A conferência do arquivo e dos metadados não avaliou a qualidade do som.

## Alcance do teste

O teste demonstrou a comunicação entre esse Polo, o adaptador usado e o VIGIA, além do armazenamento conjunto de telemetria e áudio. O modelo exato e o perfil Bluetooth do adaptador ainda precisam ser documentados. Uma sessão não mede a precisão dos sensores nem valida diagnóstico por IA.

O próximo passo é [repetir a coleta](../../VALIDATION.md) com o regime e o estado do ar-condicionado registrados, manter a posição do microfone e verificar a reprodução do áudio. A análise de repetibilidade exige coletas comparáveis em dias distintos.
