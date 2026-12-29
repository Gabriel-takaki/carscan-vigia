# Primeira coleta do Polo no CarScan

Use este roteiro depois de [conectar o ELM327 e salvar o CSV e o áudio](../README.md). Você vai vincular os dois arquivos ao mesmo teste e conferir o resultado. Deixe a API rodando no Mac com `make dev`. Os comandos abaixo partem da raiz do projeto, em um segundo Terminal.

## 1. Cadastre o Polo uma vez

Abra a [API local](http://127.0.0.1:8000/docs). Em **POST /v1/vehicles**, clique em **Try it out**, cole os dados abaixo e clique em **Execute**. Se o Polo já estiver cadastrado, procure o cadastro em **GET /v1/vehicles**.

```json
{"label":"Meu Polo","make":"Volkswagen","model":"Polo","year":2026}
```

A criação retorna **201**. Copie o campo `id` da resposta e substitua o texto entre aspas no Terminal. Use esse mesmo veículo nas próximas coletas.

```sh
VEICULO='cole-o-id-do-veiculo'
```

## 2. Importe as leituras do iPhone

Guarde o CSV original. Abra **uma cópia** em uma planilha e prepare uma tabela com uma linha por horário. Se o app exportou um sensor por linha, agrupe apenas valores com o mesmo horário. Use o horário real com fuso. Se o app forneceu segundos desde o início, some-os ao horário de início registrado. Conserve a precisão original.

| Cabeçalho aceito | Valor esperado |
|---|---|
| `timestamp` | Data e hora com fuso, por exemplo `2026-12-29T09:15:00-03:00`. Obrigatório e único por linha. |
| `rpm`, `speed_kmh` | Rotação em RPM e velocidade em km/h. |
| `coolant_c`, `battery_v` | Temperatura do líquido em °C e tensão do módulo em volts. |
| `stft_pct`, `ltft_pct` | Correções de combustível do banco 1, em porcentagem. |

Cada linha precisa ter ao menos um sinal medido. Deixe as leituras indisponíveis vazias. Exporte em UTF-8, com vírgula entre colunas e ponto decimal. Um arquivo mínimo pode ter somente o cabeçalho `timestamp,rpm` e as leituras de RPM. Códigos DTC informados pela concessionária entram separadamente em **POST /v1/sessions/{session_id}/dtcs**.

Salve a cópia como `polo-normalizado.csv` em Downloads. Use `warm_idle` apenas se o motor estava aquecido e em marcha lenta. Para motor frio em marcha lenta use `cold_idle`. Para outras condições, use `other`.

```sh
python3 tools/import_csv.py "$HOME/Downloads/polo-normalizado.csv" \
  --vehicle-id "$VEICULO" --name 'Polo - coleta 1' --regime warm_idle
```

O importador informa quantas amostras recebeu e mostra `session:` seguido do identificador da nova sessão. Guarde-o. Cada execução do importador cria uma nova sessão. Confira o relatório antes de repetir uma importação interrompida.

```sh
SESSAO='cole-o-id-da-sessao'
```

### Alternativa com um ELM327 Wi-Fi

Se o técnico usar um modelo **Wi-Fi/TCP**, o Mac pode coletar diretamente. Conecte o Mac à rede do adaptador, use o IP e a porta indicados pelo fabricante e mantenha o servidor local aberto. Execute a coleta com o motor aquecido, em marcha lenta, pois o utilitário rotula a sessão como `warm_idle`. O Mini ELM327 Bluetooth do roteiro usa o fluxo de CSV acima.

```sh
IP_ELM='endereco-IP-do-adaptador'
PORTA_ELM='porta-TCP-do-adaptador'
python3 tools/collect_wifi.py --host "$IP_ELM" --port "$PORTA_ELM" \
  --vehicle-id "$VEICULO" --seconds 60 --enable-hardware
```

Copie o identificador mostrado em `Session:` para `SESSAO`. Confira se houve `saved:` com amostras e valide o relatório. A criação de uma sessão, sozinha, também pode ocorrer quando o adaptador não responde.

## 3. Vincule o áudio à sessão

Ouça o arquivo original e confira sua duração. No Terminal, digite `shasum -a 256` seguido de um espaço, arraste o arquivo de áudio para a janela e pressione Enter. Copie a sequência de 64 caracteres do resultado.

Na [API local](http://127.0.0.1:8000/docs), abra **POST /v1/sessions/{session_id}/artifacts**. Clique em **Try it out**, preencha o campo `session_id` com o identificador da coleta e complete o corpo da requisição. Substitua os valores de exemplo pelos observados e use `null` para a duração se for desconhecida.

```json
{
  "kind": "audio",
  "sha256": "cole-aqui-os-64-caracteres",
  "description": "polo-01.m4a | início 09:15:00 -03:00 | cabine, console central | A/C desligado",
  "duration_seconds": 60
}
```

Clique em **Execute**. O retorno esperado é **201** com o mesmo `sha256` e `bytes_uploaded: 0`. Esse zero indica que a API guardou a referência. Para ouvir a gravação no futuro, guarde o arquivo original. O mesmo procedimento aceita `"kind": "vibration"` para uma medição externa de vibração.

## 4. Confira e repita

```sh
curl -fsS "http://127.0.0.1:8000/v1/sessions/$SESSAO/report" | python3 -m json.tool
```

- Confira o veículo, o nome da sessão e a origem (`csv` ou `elm`). Compare primeiro e último horário, número de amostras e alguns valores com o CSV original ou com o instrumento usado no teste.
- Em `artifacts`, compare o `sha256` com o calculado no Mac. A API guarda a duração, mas o relatório atual exibe apenas tipo, descrição e hash. Verifique a sobreposição de horários usando as anotações da coleta.
- Em `analysis.quality`, veja `total_samples`, `comparable_samples` e `ltft_assessed`. É possível importar o RPM com sucesso mesmo sem ter dados suficientes para avaliar LTFT.
- Na segunda coleta, use o mesmo cadastro do Polo. Em **GET /v1/vehicles/{vehicle_id}/compare**, preencha `left` e `right` com os dois IDs de sessão. O resultado traz as médias de RPM, temperatura, STFT e LTFT ou um motivo para a comparação indisponível.
- O comparador exige marcha lenta aquecida nas duas sessões, mesmo valor de A/C e pelo menos 12 amostras válidas por métrica em cada uma, entre 650 e 1.050 RPM e entre 75 e 115 °C. São filtros do software. O importador e o coletor marcam o A/C como desconhecido, então confira o estado real nas anotações mesmo que a API retorne `comparable: true`.
