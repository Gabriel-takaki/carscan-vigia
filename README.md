# CarScan Vigia

O CarScan acompanha o mesmo carro ao longo do tempo. Ele guarda leituras OBD2 por sessão, mostra mudanças e permite registrar o que a oficina inspecionou.

**29/12/2026 · Primeira leitura real no Polo 2026.** O VIGIA 0.4.0 recebeu seis sinais em todas as 16 rodadas por Bluetooth LE e salvou 19,74 s de áudio no mesmo check-up. A rotação variou de 973 a 987 rpm. O regime do motor ficou sem confirmação, por isso o app marcou a sessão como parcial.

[Ver o registro e o gráfico](docs/validacoes/2026-12-29-polo/) · [Consultar as 16 amostras](docs/validacoes/2026-12-29-polo/amostras.csv)

[Instalar e testar o VIGIA no iPhone](apps/mobile/README.md) · [Experimentar o painel web com dados fictícios](https://gabriel-takaki.github.io/carscan-vigia/) · [Importar a primeira coleta no Mac](docs/PRIMEIRO_TESTE_PT.md)

## Comece pelo iPhone

**[Modo viagem no Corolla Cross convencional](apps/mobile/README.md#modo-viagem)** reúne painel ao vivo, gravação local em segundo plano, gráficos, análise de variações e exportação em CSV. Antes de sair, faça o teste de um minuto com a tela bloqueada e o carro estacionado.

1. No Mac, conecte o iPhone e siga o [guia de instalação pelo Xcode](apps/mobile/README.md#instalar-pelo-mac). Para uma prévia no Safari pela rede Wi-Fi privada, rode `npm run preview:iphone` na pasta `apps/mobile` após instalar as dependências e escaneie `preview-iphone.png`.
2. Cadastre o carro, responda às perguntas opcionais e assista ao guia 3D. Em **Check-up → Demonstração → Falha simulada**, procure **P0171** no relatório. Confira **Ver demonstrações → Avisos**. A simulação fica separada da condição real do veículo.
3. Na demonstração de P0171, toque em **Ver áreas em 3D**. Gire o motor genérico e selecione admissão, [coletor](docs/screenshots/vigia-motor-3d.png) ou combustível. O destaque ajuda a entender a região, sem apontar uma peça defeituosa.
4. Em **Check-up → Leitura OBD2**, toque em **Testar microfone por 5 s** para gravar e ouvir uma prévia. Para a coleta com o técnico, siga [Conectar e validar o OBD2](apps/mobile/README.md#conectar-e-validar-o-obd2). Com **Gravar som do motor** marcado, o VIGIA registra o som durante a leitura e guarda tudo no mesmo check-up. Ouça em **Histórico → Com áudio**.
5. Abra **Perfil → Acervo 3D do Polo** para explorar [126 peças e conjuntos em 17 sistemas](apps/mobile/polo-3d/PECAS.md). O [subprojeto Polo 3D](apps/mobile/polo-3d/) também gera um visualizador para o Mac e arquivos GLB individuais.
6. Para ver a rotação do carro parado, abra [Conta-giros ao vivo](apps/mobile/README.md#conta-giros-ao-vivo), confirme o estacionamento e selecione o leitor. Ao terminar, toque em **Parar e salvar**. A curva fica em **Registros de rotação**. No [simulador de iPhone](apps/mobile/README.md#usar-o-bluetooth-do-mac-no-simulador), o VIGIA usa o Bluetooth do Mac para ler o OBD2 real.
7. Abra [Analisar som da correia](apps/mobile/README.md#analisar-o-som-da-correia). Grave 12 segundos pelo microfone do iPhone ou escolha um áudio real de um check-up. O VIGIA mostra o modelo 3D, possíveis causas do chiado e orientações de inspeção. A posição de um dano precisa de verificação visual.

O roteiro das seções 1 a 3 abaixo cobre o painel web, a coleta em CSV e a gravação de áudio externa no Mac. As bases do iPhone, do navegador e da API são independentes.

## O que já funciona

| Recurso | O que você consegue fazer hoje |
|---|---|
| Garagem móvel | Cadastrar e alternar veículos, informar quilometragem, foto e placa, responder ao guia e registrar serviços. O app iOS tem leitura de placa com confirmação manual. |
| Acompanhamento móvel | Ver avisos em quatro níveis, explorar gráficos por parâmetro, comparar check-ups compatíveis e acompanhar a manutenção. Cada veículo tem três cenários de demonstração. |
| Seis sinais por sessão | Guardar rotação (RPM), velocidade (km/h), temperatura do líquido de arrefecimento (°C), correções de combustível de curto e longo prazo do banco 1 (STFT e LTFT, %) e tensão informada pela central (V). Cada amostra tem horário. |
| Quatro leituras adicionais | A API também decodifica carga do motor, pressão absoluta do coletor, temperatura do ar de admissão e posição da borboleta se receber a resposta OBD2 correspondente. Esses quatro sinais ficam fora da série histórica atual. |
| Coleta OBD2 | O VIGIA para iPhone pode consultar um ELM327 **BLE** compatível em modo de leitura. No Mac, importe um CSV gerado por um app compatível ou use o coletor de leitura direta com ELM327 **Wi-Fi/TCP**. |
| Conta-giros | Acompanhar rotação, pico e velocidade por até 90 segundos. Ver as correções da mistura (STFT e LTFT) e a temperatura do líquido de arrefecimento. Esses dados não permitem confirmar a qualidade do combustível. O iPhone físico também pode registrar o movimento do aparelho. |
| Códigos de falha (DTCs) | Decodificar respostas simples e completas do modo 03 e registrar códigos pela API como armazenados, pendentes ou permanentes. O coletor Wi-Fi só consulta os seis sinais da primeira linha. |
| Som do motor no iPhone | [Gravar e ouvir no próprio check-up](apps/mobile/README.md#gravar-e-ouvir-o-som-do-motor). O arquivo M4A e as leituras ficam no aparelho. A triagem acústica experimental identifica tons agudos, sem confirmar a causa de um ruído. |
| Painel elétrico | [Medir a tensão da central e comparar cargas](apps/mobile/README.md#painel-elétrico-e-bcm-do-polo). No Polo 2026 é possível solicitar a contagem de falhas do BCM. A resposta desse módulo ainda precisa de validação no veículo. |
| Arquivos externos no Mac | A API associa à sessão de CSV a descrição, a duração opcional e a impressão digital SHA-256 de um arquivo externo de áudio ou vibração. O original fica com você. |
| Veículos e histórico | Cadastrar veículos, separar coletas por data, origem e condição de operação, guardar os dados localmente e consultar o histórico de eventos. Reenviar uma amostra idêntica à mesma sessão preserva uma única leitura. |
| Painel e alertas | Ver o gráfico de LTFT, as últimas leituras e os achados por sessão. Há regras experimentais para aumento de LTFT, temperatura elevada e DTCs, com orientações específicas para P0171, P0300 e P0301. |
| Comparação e oficina | Comparar médias de duas sessões equivalentes do mesmo veículo pela API, exportar relatório JSON e registrar uma inspeção. Uma intervenção pode ser concluída, cancelada ou marcada como verificada após a conclusão. |

**“Sem alerta”** descreve o resultado das regras aplicadas àquela coleta. O relatório informa quantas amostras serviram à análise. A confirmação de uma peça defeituosa depende de diagnóstico em oficina.

## 1. Teste o painel antes de ir ao carro

Abra a [demonstração](https://gabriel-takaki.github.io/carscan-vigia/). Escolha **Referência** e confira as 40 leituras e a origem **Simulada**. Em **Tendência**, procure o achado de correção de combustível. Em **Falha simulada**, procure o código **P0171**. Clique em **Exportar dados** e abra o JSON. Se os três resultados conferem, você já sabe reconhecer uma sessão e exportá-la.

## 2. Conecte o adaptador no Polo e registre um minuto

O manual brasileiro do Polo 2026 localiza a tomada OBD2 junto aos pés do motorista, próxima à caixa de fusíveis, e orienta que a leitura da tomada seja feita pela concessionária Volkswagen. Para o primeiro teste no seu Polo, combine essa etapa com a concessionária e leve o Mini ELM327 e o iPhone. [Manual do Polo 2026, seção “Leitura do registro de falhas do veículo”](https://www.vw.com.br/idhub/content/dam/onehub_pkw/importers/br/literatura-de-bordo/manual-novo-polo/my26/26A_5B1_POL_66_Manual_de_instrucoes.pdf#page=238)

1. **Plugue e identifique.** Com o Polo estacionado e o freio de estacionamento aplicado, o técnico encaixa o adaptador com a ignição desligada e depois liga a ignição. O motor pode ficar desligado para este teste de conexão. Anote o nome do adaptador e o app indicado na caixa.
2. **Conecte o iPhone.** Se o adaptador for Bluetooth LE e compatível com o **Car Scanner ELM OBD2**, ative o Bluetooth do iPhone. Dentro do app, abra **Configurações → Adaptador → Bluetooth 4.0 (LE) → Selecionar dispositivo**. Escolha o ELM e toque em **Conectar**. Confirme a conexão com a **ECU** (central do motor). Se só aparece o nome do adaptador, a comunicação com o carro ainda está pendente. [Guia do Car Scanner para iPhone](https://www.carscanner.info/ios-bt4/)
3. **Grave a telemetria.** Ative **Gravação de dados** e exiba RPM, temperatura e os demais sinais disponíveis na tela de dados ao vivo. Com o motor em marcha lenta e o veículo ao ar livre, registre cerca de 60 segundos. Confira RPM acima de zero e velocidade zero com o carro parado. Anote horário com fuso, ar-condicionado ligado/desligado e se o motor estava frio ou aquecido. [Gravação e exportação no Car Scanner](https://www.carscanner.info/records/)
4. **Grave o som no mesmo intervalo.** Deixe o iPhone na telemetria. No Mac, abra **QuickTime Player → Arquivo → Nova Gravação de Áudio**. Mantenha o microfone num ponto fixo da cabine, grave e salve o arquivo. Anote a posição e os horários de início e fim. Reproduza alguns segundos e confirme que o som do motor está audível. [Como gravar áudio no QuickTime](https://support.apple.com/guide/quicktime-player/record-audio-qtpf25d6f827/mac)
5. **Encerre e guarde os originais.** No Car Scanner, toque em **Desconectar** para salvar. Na lista de gravações, deslize o registro para a esquerda e escolha **Mais → Compartilhar → CSV**. Envie o CSV ao Mac e guarde-o com o áudio e as anotações. O técnico desliga a ignição e retira o adaptador. [Exportação no iOS](https://www.carscanner.info/records/)

## 3. Valide o resultado no Mac

O ambiente deste projeto já está instalado no seu Mac. Abra o Terminal e execute:

```sh
cd "$HOME/Documents/ChatGPT/carscan vigia"
source .venv/bin/activate
make test
make dev
```

Abra o [painel local](http://127.0.0.1:8000/). Para colocar **sua coleta** nele, siga o [passo a passo de importação do CSV e vínculo do áudio](docs/PRIMEIRO_TESTE_PT.md). O botão **Carregar demonstração** cria sessões fictícias.

<details>
<summary>Instalar em outro Mac</summary>

Com Python 3.12 instalado, abra o Terminal na pasta do projeto e execute:

```sh
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r apps/api/requirements-dev.txt
make test
make dev
```

</details>

| O teste passou quando… | Onde conferir |
|---|---|
| A central respondeu e o RPM medido corresponde aproximadamente ao conta-giros em marcha lenta. | Dados ao vivo no iPhone. |
| Há várias leituras reais, com horários diferentes, cobrindo aproximadamente o minuto registrado. | CSV original e relatório da sessão. Confira o veículo, a origem `csv` ou `elm` e a quantidade de amostras. |
| O som é audível, o intervalo coincide com a telemetria e a impressão digital do arquivo confere. | Arquivo de áudio no Mac, horários anotados e campo `artifacts` do relatório. |
| Uma segunda coleta pode ser comparada à primeira. | Repita em outro dia, com o mesmo veículo, marcha lenta aquecida, ar-condicionado no mesmo estado e microfone no mesmo ponto. Confira `comparable` na API. |

Se o **iPhone não encontrar o ELM**, confira a alimentação, a permissão de Bluetooth e o modelo/app indicado na caixa. Se o ELM aparecer sem conexão com a ECU, peça ao técnico para verificar a ignição e o perfil do veículo. Se apenas um sensor retornar `NO DATA`, deixe o campo vazio e registre quais sinais responderam.

## O que foi validado nesta versão

Passaram 20 testes da API, 52 testes de lógica móvel e 14 testes de interface em WebKit e Chromium com um arquivo de áudio local. Sem arquivo, dois testes opcionais ficam de fora. No navegador, os testes simulam a ponte nativa para verificar áudio, reabertura do relatório e respostas de mais de um módulo CAN. Esses testes ficam separados das medições no veículo.

Em um iPhone 17 Pro, o VIGIA cadastrou dois veículos fictícios, leu uma placa gerada para o teste com o Apple Vision e exibiu os cinco capítulos do tutorial 3D. Ao fechar e reabrir o app, o SQLite preservou a seleção do veículo, as respostas do guia e a manutenção. A foto voltou a aparecer. Foi possível comparar dois check-ups simulados sem levar o aviso P0171 para o histórico real. O [teste no iPhone](apps/mobile/README.md#teste-automático-no-iphone) usou uma base separada e removeu os registros fictícios ao terminar.

Na [coleta física do Polo](docs/validacoes/2026-12-29-polo/), conferimos a sessão real, os valores recebidos e o arquivo de áudio associado no iPhone. Ainda falta verificar a qualidade do som, repetir a leitura em condições comparáveis e testar a câmera com uma placa física.

Em uma coleta separada, o conta-giros no simulador recebeu dados reais do Polo pelo Bluetooth do Mac. Dois módulos responderam com rotações ligeiramente diferentes. O VIGIA acompanhou o módulo `7E8`, que também respondeu às consultas de mistura. A base local guardou 136 amostras em 88,9 segundos entre a primeira e a última, com pico de 3.649 rpm e velocidade sempre em 0 km/h. Houve 46 leituras de STFT, 45 de LTFT e 45 de temperatura. O teste não incluiu áudio nem o acelerômetro do iPhone.

No Mac, um ELM327 simulado entregou os seis sinais ao mesmo coletor usado com Wi-Fi. Um CSV de teste gerou 38 amostras e o relatório preservou o SHA-256 de um arquivo de áudio de teste. No Chrome, foram verificados os três cenários, a exportação JSON e o registro de inspeção. A coleta física no iPhone usou Bluetooth LE. O coletor Wi-Fi ainda precisa de validação no veículo.

O histórico nesta pasta reúne os 42 arquivos do pacote CarScan VIGIA v0.2 e as revisões posteriores do CARSCAN. A [arquitetura e lista de rotas](docs/ARCHITECTURE.md), o [protocolo de validação](docs/VALIDATION.md) e a [licença MIT](LICENSE) acompanham o código.
