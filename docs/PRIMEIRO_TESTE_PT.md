# CARSCAN — primeiro teste

Objetivo inicial: registrar dados OBD2, áudio e, mais adiante, vibração em condições repetíveis para comparar o carro consigo mesmo ao longo do tempo.

## Informações necessárias

- Adaptador OBD2: Mini ELM327 genérico azul, anunciado como Bluetooth. A embalagem do aparelho informa compatibilidade com iPhone; tipo de Bluetooth e aplicativo recomendado ainda precisam ser confirmados na caixa/manual.
- Veículo: Volkswagen Polo 2026; motorização e combustível ainda não informados.
- Dispositivos disponíveis: Mac e iPhone. Primeiro teste planejado no iPhone.

## Próximo passo: verificar a conexão

1. Se a caixa indicar um aplicativo, comece por ele. Caso não indique, teste o [Car Scanner ELM OBD2](https://apps.apple.com/br/app/car-scanner-elm-obd2/id1259933623), gratuito para a leitura inicial.
2. Plugue o ELM327 na porta OBD2 do Polo e ligue a ignição. Não é preciso ligar o motor para testar a conexão.
3. No iPhone, ative o Bluetooth. No Car Scanner, abra **Configurações → Adaptador**, escolha **Bluetooth 4.0 (LE)**, selecione o dispositivo OBD encontrado e toque em **Conectar**. O guia do app orienta fazer a seleção dentro dele, sem parear antes nos Ajustes do iPhone.
4. Confirme que o aplicativo detecta a ECU e mostra dados do veículo. Com o motor ligado em marcha lenta, confira se o RPM varia. Registre também a temperatura e os PIDs disponíveis. Não apague códigos de falha.

O anúncio especifica apenas "Bluetooth", e a caixa informa suporte a iPhone. A conexão real precisa ser confirmada no dispositivo. Se o Car Scanner não encontrar o adaptador, verifique qual aplicativo a caixa indica antes de concluir que o hardware é incompatível.

## Primeira coleta

1. Com o veículo parado em local ventilado, plugue o adaptador OBD2 na porta de diagnóstico.
2. Ligue a ignição e confirme que o aplicativo ou computador consegue ler os dados. Não apague códigos de falha.
3. Registre a identificação do veículo e os PIDs disponíveis. Anote também códigos de falha presentes ou pendentes.
4. Com o motor aquecido e em marcha lenta, grave 60 segundos de dados e áudio. Anote se o ar-condicionado estava ligado.
5. Se for seguro e permitido pelo manual do veículo, repita uma gravação curta em aceleração leve, com o carro parado. Não se aproxime de correias, ventoinhas ou peças quentes.
6. Repita a mesma coleta em dias diferentes, mantendo a posição do telefone/microfone e as condições tão parecidas quanto possível.

## Dados OBD2 prioritários

- Carimbo de tempo, RPM, velocidade, temperatura do líquido de arrefecimento e tensão do módulo, quando disponíveis.
- Carga calculada, temperatura do ar de admissão, pressão do coletor e correções de combustível, quando disponíveis.
- Códigos de falha (DTCs), estado da luz de injeção e dados congelados (*freeze frame*), quando disponíveis.

Cada veículo oferece um conjunto diferente de PIDs. O primeiro teste deve consultar o que o carro realmente suporta.

## Critério de sucesso do primeiro protótipo

Conseguir salvar uma sessão com horário, identificação do veículo, séries temporais OBD2, um arquivo de áudio e observações do motorista. O passo seguinte será sincronizar esses registros e comparar sessões equivalentes, antes de tentar classificar defeitos.
