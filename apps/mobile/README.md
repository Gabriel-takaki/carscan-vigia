# CarScan VIGIA para iPhone

Cadastre o carro e faça a primeira demonstração sem conectar nada ao veículo. O aplicativo instalado funciona sem servidor. A garagem fica no iPhone.

Na [primeira leitura real do Polo 2026](../../docs/validacoes/2026-12-29-polo/), o VIGIA 0.4.0 registrou 16 rodadas com seis sinais cada e 19,74 s de áudio. A sessão ficou parcial porque a condição do motor foi registrada como **Outro / não sei**. A compatibilidade observada se limita ao conjunto testado.

## Instalar pelo Mac

Use o Xcode com suporte ao iOS do aparelho, uma conta Apple e Node.js 22.12 ou mais recente. O projeto foi compilado com Node 24 e Xcode 26.2. Na primeira preparação, o Mac precisa de internet para baixar as dependências.

1. Conecte o iPhone desbloqueado ao Mac pelo cabo e confirme a confiança no computador. No Xcode, confira se o aparelho aparece em **Window → Devices and Simulators**.
2. Para executar uma versão de desenvolvimento, o iOS 16 ou superior exige o **Modo de Desenvolvedor**. Em **Ajustes → Privacidade e Segurança**, leia o aviso, ative o modo, reinicie e confirme no aparelho. A opção aparece após iniciar o pareamento. Esse modo reduz algumas proteções do iOS e pode ser desativado após os testes. [Instruções da Apple](https://developer.apple.com/documentation/xcode/enabling-developer-mode-on-a-device)
3. Na raiz do projeto, execute os comandos abaixo. O último prepara o pacote e abre o Xcode.

```sh
cd apps/mobile
npm ci
npm run ios
```

4. No Xcode, selecione **App → TARGETS → App → Signing & Capabilities**. Habilite **Automatically manage signing** e escolha seu **Team**. Se necessário, adicione sua conta em **Xcode → Settings → Accounts**. Se o identificador `com.carscan.vigia` já estiver em uso, escolha um identificador único e mantenha o mesmo nos próximos testes. [Guia de assinatura e execução da Apple](https://developer.apple.com/documentation/xcode/running-your-app-on-simulated-or-physical-devices)
5. Selecione o iPhone como destino e pressione **⌘R**. Se o iOS solicitar confiança no desenvolvedor, confira a identidade em **Ajustes → Geral → VPN e Gerenciamento de Dispositivo**. A tela de abertura deve mostrar **Adicionar veículo**.

Se o Xcode indicar **iOS is not installed**, confira **Xcode → Settings → Components**, o espaço disponível e o suporte à versão do aparelho. `npm run ios:build` compila e confere um pacote ARM64 sem assinatura. A instalação exige a assinatura e o pareamento acima.

### Renovar a instalação com a conta pessoal

Com **Personal Team**, o perfil vale sete dias a partir da emissão. Para renovar, conecte o iPhone, abra `ios/App/App.xcodeproj`, selecione o aparelho e use **⌘R**. Se alterou o código da interface, execute `npm run ios` antes. Mantenha a mesma equipe e o mesmo identificador do app. Evite desinstalar o VIGIA para preservar a garagem local. [Limites da conta pessoal da Apple](https://developer.apple.com/help/account/basics/about-your-developer-account)

O projeto aceita uma configuração opcional de assinatura para a compilação de desenvolvimento em `ios/signing.local.xcconfig`. O arquivo pode conter `DEVELOPMENT_TEAM = <identificador da equipe>` e fica fora do Git.

## Roteiro de cinco minutos sem adaptador

| Faça o teste | Confira o resultado |
|---|---|
| Toque em **Adicionar veículo**. Preencha os dados. Foto e placa são opcionais. | O guia abre após salvar. Em **Ler placa**, confira os caracteres antes de tocar em **Usar placa**. |
| Responda às três perguntas ou toque em **Pular pergunta**. | Ao sair antes do fim e reabrir, **Continuar o guia inicial** retoma a etapa salva. |
| Veja os cinco capítulos, pause e repita um trecho. | O guia apresenta o leitor, a tomada, o encaixe, a ignição e a conexão. Em **Perfil → Como instalar o OBD2**, é possível rever tudo. Sem WebGL, há ilustrações locais. |
| Toque em **Fazer check-up → Demonstração → Falha simulada → Iniciar demonstração**. | O relatório identifica a simulação, exibe P0171 e mostra 40 amostras em **Detalhes técnicos**. |
| No relatório de P0171, toque em **Ver áreas em 3D**. | Arraste para girar, use dois dedos para ampliar e selecione **Admissão**, **Coletor** ou **Combustível**. O destaque muda junto com o texto. A ilustração representa um motor genérico de três cilindros. Ela não localiza uma falha no seu carro. |
| Toque em **Ver demonstrações → Avisos**. Depois volte a **Início**. | P0171 aparece na simulação. A tela inicial ainda informa que o primeiro check-up está pendente. |
| Execute **Referência** ou **Tendência** e abra **Ver demonstrações → Histórico → Comparar check-ups**. | O gráfico permite alternar os sinais. Referência tem valores estáveis. Tendência simula aumento da correção de combustível. |
| Em **Avisos → Registrar manutenção**, salve uma troca de óleo. | Em **Início → Histórico**, confira serviço, data e quilometragem. As respostas do guia aparecem separadas dos serviços confirmados. |
| Cadastre outro carro em **Garagem**, alterne entre eles, feche e reabra o app. | O app conserva a seleção. Cada veículo mantém seu histórico, suas fotos e suas simulações. |

Para experimentar no Mac, use `npm run dev` e abra o endereço local exibido. Para testar no Safari do iPhone antes de assinar, execute `npm run preview:iphone` na pasta `apps/mobile` e escaneie o arquivo `preview-iphone.png` no Mac. Use a mesma rede Wi-Fi privada e mantenha o Mac acordado. O link HTTP dura 90 minutos ou até **Ctrl+C**. Use dados de teste. O endereço muda a cada execução e a garagem do navegador é independente. O Safari não acessa os módulos nativos de BLE, SQLite e leitura de placa.

## Acervo 3D do Polo

Em **Perfil → Acervo 3D do Polo → Escolher peça**, busque `pinça`, selecione **Pinça de freio** e gire a peça. Confira a descrição e a posição típica. Em **Próxima**, aparecem as pastilhas. Também dá para filtrar por sistema e versão. Os modelos são ilustrativos e a aplicação exata depende da configuração do carro.

Na demonstração do P0171, abra **Ver áreas em 3D → Combustível → Explorar peça no acervo do Polo**. Confira se abriu o **Bico injetor** e volte ao relatório. Essa navegação funciona sem leitor e sem gravar áudio.

[Consultar as 126 peças](polo-3d/PECAS.md) · [Gerar o visualizador offline e os arquivos 3D](polo-3d/README.md)

## Modo viagem

Abra **Modo viagem** no VIGIA instalado no iPhone. O perfil rápido **Toyota Corolla Cross** corresponde à versão convencional. A escolha vale para a viagem e preserva a garagem e os check-ups do Polo. Para outro carro, selecione o cadastro correto. A seleção é manual, sem consulta ao chassi.

### Teste antes de sair

1. Estacione em local seguro ao ar livre, acione o freio de estacionamento e fixe o telefone. Confira no manual do ano do seu veículo se pode manter o leitor instalado. Em caso de dúvida, use **Só iPhone**. O adaptador deve ficar livre dos pedais e dos comandos.
2. Com o leitor BLE instalado conforme o manual, ligue a ignição e feche outros apps OBD2. Abra **Modo viagem → OBD2 → Buscar leitor OBD2** e toque no leitor correto. A conexão é feita no VIGIA.
3. Deixe **Incluir velocidade e altitude do GPS** marcado se quiser essas medições junto do OBD2. Confirme o estacionamento, toque em **Iniciar viagem** e permita o uso da localização durante o uso do app. Se preferir dispensar a localização, desmarque o GPS antes de iniciar pelo OBD2.
4. Aguarde **Gravando**, a velocidade da central em **0 km/h** e o contador de valores aumentando. Com o motor funcionando, confira se a rotação acompanha o painel do carro. Um traço significa que não chegou uma leitura válida e recente.
5. Ainda estacionado, anote o contador e bloqueie a tela por 60 segundos. Desbloqueie, volte ao VIGIA e confira se o número **em segundo plano** aumentou. Toque em **Encerrar e analisar**. Verifique a curva de velocidade OBD2 ou rotação e a cobertura do período. O contador inclui sensores do iPhone e, sozinho, não comprova continuidade do OBD2.
6. Reabra o teste no **Histórico de viagens**. Para a viagem de verdade, inicie outra gravação enquanto estiver estacionado. Pode bloquear a tela depois de confirmar **Gravando**. Não force o encerramento do app. Se estiver dirigindo, só interaja com o aparelho depois de estacionar novamente. [Orientações sobre o uso do celular ao volante](https://www.gov.br/dnit/pt-br/assuntos/noticias/dnit-ressalta-os-perigos-de-utilizar-o-celular-no-transito-1)

### O que fica salvo

- **OBD2** registra a velocidade, rotação, carga, temperatura de arrefecimento, tensão da central, ajustes de mistura do banco 1, temperatura de admissão, pressão absoluta, posição da borboleta e vazão de combustível quando disponíveis. A frequência depende do leitor e da central. As consultas são sequenciais. O modo viagem não consulta o BCM nem altera parâmetros do carro.
- **Só iPhone** registra velocidade e altitude por localização e movimento do aparelho, quando disponíveis. Para iniciar, aguarde uma velocidade GPS confiável com o carro parado. Este modo não avalia o motor. A aceleração mostra a intensidade do movimento do telefone nos três eixos.
- **Privacidade**. O VIGIA grava no iPhone sem coordenadas, microfone ou envio automático para servidores. O histórico da viagem identifica o veículo selecionado e o horário. **Exportar CSV** abre o compartilhamento do iOS para os valores individuais com tempo em milissegundos desde o início, sinal, valor, origem, segmento de conexão e indicador de segundo plano.
- **Falhas**. Se o Bluetooth cair, o app tenta reconectar ao mesmo leitor e separa os segmentos. O iOS pode suspender ou encerrar o processo. Ao reabrir, um registro interrompido preserva as linhas completas gravadas. Se não houver leituras, confira as permissões e teste novamente com o carro estacionado. [Execução em segundo plano com Core Bluetooth](https://developer.apple.com/library/archive/documentation/NetworkingInternetWeb/Conceptual/CoreBluetooth_concepts/CoreBluetoothBackgroundProcessingForIOSApps/PerformingTasksWhileYourAppIsInTheBackground.html)

### Ao chegar

Depois de estacionar, toque em **Encerrar e analisar**. Veja a cobertura, os picos e o gráfico de cada sinal. Distância estimada e velocidade média usam a fonte escolhida, com intervalos de até quatro segundos no mesmo segmento. O GPS nunca preenche falhas da velocidade OBD2.

A análise local usa vizinhos mais próximos (k-NN) para encontrar variações incomuns na própria viagem. Exige pelo menos 12 trechos válidos de 20 segundos e sete referências semelhantes por comparação. Uma leitura rápida pode ficar sem análise. Os destaques mostram o momento, a mediana medida e a referência observada. O resultado orienta a revisão dos dados e não confirma falhas mecânicas, qualidade do combustível ou segurança para dirigir.

## Conta-giros ao vivo

Na tela inicial, abra **Conta-giros ao vivo**. A leitura é exclusiva para o carro parado, ao ar livre e com freio de estacionamento acionado. Observe as orientações do fabricante para a tomada de diagnóstico, inclusive a [orientação da Volkswagen para o Polo](#conectar-e-validar-o-obd2). Não é necessário acelerar para validar a conexão.

1. Confirme o estacionamento. Selecione **Buscar leitor BLE** e depois **Iniciar** no leitor correto. Aproxime o aparelho do leitor e encerre qualquer outra conexão ao adaptador antes da busca.
2. Acompanhe as rotações por minuto, a velocidade, o pico **amostrado** e a curva. O aplicativo consulta a velocidade antes de cada leitura de rotação. Ao detectar movimento, perder a conexão ou não conseguir confirmar a velocidade, encerra a leitura e preserva eventuais pontos válidos.
3. Toque em **Parar e salvar** ou aguarde o fim da janela de 90 segundos. Abra uma medição em **Registros de rotação** para rever a curva. As séries ficam na base local, separadas dos check-ups. O conta-giros não grava áudio. A consulta do BCM é opcional.

No iPhone físico, **Registrar acelerômetro do iPhone** inclui uma amostra do movimento do aparelho nos eixos X, Y e Z junto a cada leitura de rotação quando o sensor está disponível. O painel mostra a magnitude em m/s² sem a gravidade. O sinal depende da fixação e do movimento do aparelho. A rotação vem do OBD2.

No Polo testado, os módulos CAN `7E8` e `7E9` enviam rotações que podem diferir na mesma consulta. O app solicita a identificação dos módulos ao leitor (`ATH1`) e mantém a rotação e a mistura da mesma fonte. Neste Polo, o `7E8` informou os dois ajustes. O quadro mostra o identificador usado. Se faltar uma rotação válida, o VIGIA tenta mais duas vezes, sempre conferindo a velocidade antes. Nenhuma lacuna recebe zero, média ou repetição da última amostra.

O quadro **Combustível** mostra o último ajuste de curto prazo (STFT), o de longo prazo (LTFT) do banco 1 e a temperatura do líquido de arrefecimento. As consultas `0106`, `0107` e `0105` se alternam, uma por ciclo de velocidade e rotação. Cada resposta tem horário próprio. O painel distingue um zero medido de uma resposta indisponível. Ao concluir, abra **Ver medições da mistura**. Os registros antigos sem essas consultas continuam sem valores.

Esses parâmetros descrevem a atuação da central. Eles não medem octanagem, água, contaminantes ou conformidade do combustível. A tela não atribui nota de qualidade. Para verificar o produto, consulte as [orientações da ANP](https://www.gov.br/anp/pt-br/acesso-a-informacao/perguntas-frequentes).

### Painel elétrico e BCM do Polo

1. Em **Conta-giros ao vivo**, confirme que o carro está estacionado. Para o Volkswagen Polo 2026, a opção **Consultar BCM do Polo ao iniciar** solicita uma única contagem de códigos antes de registrar a curva. Deixe desmarcada para medir só os sinais do motor.
2. Selecione seu leitor. No quadro **Elétrica**, confira a tensão que a central informa no PID `0142`. O histórico usa o horário da resposta de tensão. Um traço ou “Indisponível” indica que não há valor para aquele ponto.
3. Para observar uma mudança de carga, toque em **Marcar referência** e acione os faróis pelo comando normal. Compare a variação e retorne a luz à posição adequada. O gráfico mostra os extremos observados. O valor pode oscilar ou ficar estável e não mede diretamente os polos da bateria.
4. Depois de salvar, abra **Ver medições elétricas** para escolher outro instante como referência. A escolha é temporária. Todas as medições válidas continuam na série.

O teste de BCM exige CAN de 11 bits a 500 kbit/s e confirmação de velocidade zero. A consulta de leitura UDS `19 01 09` pede a contagem de códigos com teste falho ou falha confirmada. O VIGIA usa o par de endereços de diagnóstico `70E / 778` como hipótese para o Polo. Só aceita a contagem se a fonte, o formato e a máscara forem válidos. Usa comandos fixos do leitor e restaura o endereço e filtro OBD2 após a consulta. Se o leitor não confirmar a restauração, interrompa a coleta e reinicie o adaptador conforme o fabricante.

Sem resposta, recusa e zero códigos são resultados diferentes. A contagem não identifica uma lâmpada específica, não cobre todos os estados de falha e não substitui uma inspeção. O app não faz desbloqueio, codificação, teste de atuadores ou limpeza de erros.

### Usar o Bluetooth do Mac no simulador

Com o VIGIA instalado em um simulador iOS em execução, na configuração **Debug**, rode `npm run sim:ble` em `apps/mobile`. Se houver vários simuladores ligados, passe o identificador do destino com `npm run sim:ble -- <UDID>`. Autorize o Bluetooth para **VIGIA BLE** no Mac. Na tela inicial do app, abra **Conta-giros ao vivo**. Para abrir essa tela diretamente com um veículo já cadastrado, use `xcrun simctl launch --terminate-running-process booted com.carscan.vigia --vigia-rpm` somente fora de uma gravação.

O auxiliar usa o Bluetooth do Mac e arquivos temporários no cache do VIGIA no simulador. Ele permite os comandos fixos de configuração, velocidade, RPM, tensão, STFT, LTFT e temperatura, além da consulta opcional do BCM. O simulador não fornece o acelerômetro do iPhone. Os registros ficam no simulador, separados da garagem do aparelho físico. O auxiliar encerra após uma hora de inatividade. Use o menu **VIGIA → Desconectar e sair** no Mac para encerrá-lo antes e rode o comando de novo após reinstalar o app.

## Analisar o som da correia

1. No iPhone, abra **Analisar som da correia**. Estacione ao ar livre com o freio de estacionamento acionado. Mantenha o celular na cabine, longe das partes móveis. Se houver ruptura ou dano grave conhecido, não ligue o motor para testar.
2. Confirme o estacionamento e toque em **Gravar som · 12 s**. Deixe o motor em marcha lenta. Evite conversar e desligue o rádio. A gravação termina sozinha, ou toque em **Parar e analisar**. O leitor OBD2 é dispensável nessa tela.
3. Também é possível selecionar um áudio do check-up em **Áudios deste carro** ou usar **Analisar arquivo de áudio** (até 3 minutos e 12 MB). O áudio de check-ups reais é analisado ao abrir o relatório. O arquivo importado e suas marcações são temporários. As gravações do microfone e as observações associadas ficam no aparelho.
4. Confira a forma de onda e o resultado. A triagem procura tons agudos sustentados ou repetidos entre 1,2 e 7 kHz. Mostra frequência e intervalo quando encontra um padrão. Áudio curto, baixo, saturado ou inconclusivo não comprova que a correia esteja em boas condições.
5. Arraste o modelo para girar e use **+** para ampliar. O vermelho na correia inteira aponta uma hipótese para inspeção. Um trecho específico só fica vermelho após **Marcar dano visto em inspeção**. Mova o controle até a posição observada, confirme ou remova a anotação. O desenho não reproduz o trajeto exato do motor.

A análise local usa regras experimentais de sinal. Sons de outras fontes podem gerar o mesmo padrão. O aplicativo não consegue confirmar ressecamento, indicar um ponto físico de ruptura pelo som ou avaliar a correia dentada. Peça uma avaliação da correia de acessórios, do alinhamento, do tensor, dos rolamentos e de eventual contaminação antes de decidir a troca. [Dayco sobre chiados](https://www.dayco.com/techhub/what-should-i-do-if-the-belt-is-making-a-squealing-noise/) · [Gates sobre o tensor](https://www.gates.com/content/dam/documents-library/tech-tips-bulletins/tt004-15.pdf)

## Gravar e ouvir o som do motor

1. Abra o VIGIA instalado, selecione o veículo e entre em **Check-up → Leitura OBD2**. A opção **Gravar som do motor** vem marcada. Desmarque para coletar apenas o OBD2.
2. Antes de conectar o leitor, toque em **Testar microfone por 5 s**, permita o acesso e reproduza a prévia. Esse teste funciona sem o adaptador. A prévia é temporária e sai ao deixar a tela. Se recusou a permissão, confira **Ajustes → Privacidade e Segurança → Microfone → VIGIA**.
3. Mantenha o iPhone fixo na cabine, com o microfone livre. Desligue o rádio e evite conversas. Use o mesmo local nas próximas medições. Se um acessório de áudio impedir o uso do microfone interno, desconecte o acessório e repita a prévia.
4. Siga o roteiro de conexão abaixo. Ao selecionar o leitor, permita o microfone se solicitado. Depois de identificar e configurar o adaptador, o app inicia o áudio antes da primeira consulta aos sensores. Confira **Som do motor → Gravando**. Mantenha a tela ativa e o VIGIA em primeiro plano.
5. A gravação termina com a leitura. A duração depende do adaptador e tem limite de três minutos. Abra **Início → Histórico**, selecione a sessão marcada **Com áudio** e toque em reproduzir em **Som do motor**. Confira o horário, a duração e as amostras em **Detalhes técnicos**. Feche e reabra o VIGIA para conferir se a gravação continua disponível.

Se a central não entregar nenhuma amostra, o arquivo é descartado. Se a conexão cair após a primeira amostra, **Salvar leitura parcial** mantém o trecho de áudio e as leituras disponíveis. **Descartar e tentar de novo** remove ambos. Se o microfone for interrompido, o app sinaliza o trecho parcial quando ele for legível. Se o áudio falhar, as leituras recebidas ainda podem ser salvas.

O arquivo M4A fica no armazenamento local do aplicativo, excluído do backup, com horário de início, duração e frequência de amostragem registrados no check-up. As demonstrações e a prévia no navegador não gravam. O VIGIA não usa o som para diagnosticar defeitos.

## Conectar e validar o OBD2

**No Polo 2026 brasileiro, a Volkswagen orienta que a concessionária faça a leitura da tomada.** Leve o adaptador e o iPhone à concessionária. A tomada fica na região dos pés do motorista, próxima à caixa de fusíveis. [Manual brasileiro do Polo, página 238 do PDF](https://www.vw.com.br/idhub/content/dam/onehub_pkw/importers/br/literatura-de-bordo/manual-novo-polo/my26/26A_5B1_POL_66_Manual_de_instrucoes.pdf#page=238)

1. Confirme se o leitor oferece **Bluetooth Low Energy (BLE)** compatível com iPhone e protocolo ELM327. Um nome Bluetooth ou a cor do adaptador não comprovam compatibilidade.
2. Com o carro estacionado, freio de estacionamento acionado e ignição desligada, peça ao técnico para localizar a tomada de 16 pinos, alinhar o lado mais largo e encaixar sem forçar. Siga o manual do veículo. Caso seja necessário manter o motor funcionando, use uma área ao ar livre. Nunca acompanhe o teste dirigindo.
3. Ligue a ignição conforme o manual. Feche outros apps que possam estar usando o leitor. Ative o Bluetooth no iPhone e abra **Check-up → Leitura OBD2**. Confirme o estacionamento e informe a condição do motor e do ar-condicionado.
4. Toque em **Buscar adaptador BLE**, permita o Bluetooth e selecione apenas o seu leitor. O app verifica a identificação e aguarda a central. Encontrar o adaptador ainda não confirma comunicação com a central.
5. Aguarde a coleta em primeiro plano. O alvo são **16 rodadas** de consultas. Compare a rotação com o painel em marcha lenta. Em **Detalhes técnicos**, confira valores, número de amostras e disponibilidade dos códigos. Ao terminar, o app encerra a conexão. O estado **OBD2 desconectado** é esperado depois do teste.
6. Em caso de interrupção depois da primeira amostra, escolha se deseja salvar a leitura parcial. Se o carro indicar movimento, a coleta é interrompida. Confira o resultado em **Início → Histórico**.

| Resultado | O que verificar |
|---|---|
| Nenhum leitor aparece | Alimentação, permissão em **Ajustes → Privacidade e Segurança → Bluetooth**, tipo BLE e conexão com outro app. Bluetooth clássico genérico e Wi-Fi ficam fora do fluxo BLE. |
| Leitor aparece, mas a central não responde | Peça ao técnico para verificar ignição, perfil e suporte a ELM327. Anote o modelo e a mensagem. Não troque uma leitura ausente por uma simulação. |
| Sinal ou código indisponível | A resposta pode estar ausente, incompleta ou fora dos formatos aceitos. **Indisponível** é diferente de **Nenhum registrado**. Um código anterior ainda sem nova consulta válida fica marcado como **não reavaliado**. |
| Não há comparação | Repita com o mesmo carro, modo e ar-condicionado conhecido, em marcha lenta aquecida. São exigidas pelo menos 12 leituras válidas de rotação, temperatura e ambas as correções em cada sessão. |

## O que está integrado

- **No iPhone** a garagem usa SQLite local e as fotos ficam em arquivos do aplicativo. O app não sincroniza com outra instalação nem com a API. Remover o app pode apagar a garagem. A versão atual não tem exportação ou restauração da garagem móvel.
- **Placa** usa Apple Vision localmente e permite digitação manual. A consulta pública exige também o serial do QR Code. A integração oficial requer autorização e contratação. Não contratamos esse serviço. O formulário aceita um provedor futuro por meio de `PlateLookup`. [Consulta pública da Senatran](https://www.gov.br/pt-br/servicos/consultar-online-os-dados-de-placa-veicular) e [catálogo oficial de APIs](https://www.gov.br/conecta/catalogo/apis/wsdenatran)
- **Leitura real** tenta coletar RPM, velocidade, temperatura do líquido de arrefecimento, tensão da central, STFT e LTFT do banco 1 e códigos armazenados. O check-up usa comandos AT de identificação e configuração e consultas OBD2 dos modos 01 e 03. Apenas no conta-giros do Polo 2026 existe a consulta opcional de contagem UDS. O app não apaga falhas, programa módulos ou aciona atuadores.
- **Avisos** distinguem informações do motorista, manutenção, leituras reais e dados fictícios. Há quatro níveis de prioridade. As regras de variação de tensão, temperatura e ajustes de combustível são experimentais. Uma leitura sem avisos não certifica o estado do carro.
- **Manutenção** usa os dados do serviço registrado. Para o Polo 2026, com uso normal, o limite considerado é 10.000 km ou 12 meses. No uso severo, 10.000 km ou 6 meses. Vale o primeiro limite alcançado. Para outros veículos, consulte o manual. [Plano de manutenção do Polo](https://www.vw.com.br/idhub/content/dam/onehub_pkw/importers/br/literatura-de-bordo/manual-novo-polo/my26/26A_5B1_POL_66_Manual_de_instrucoes.pdf#page=224)
- **Som do motor** fica disponível no histórico do iPhone quando gravado. O [roteiro no Mac](../../docs/PRIMEIRO_TESTE_PT.md) cobre um fluxo independente com CSV e arquivos externos. A captura de vibração ainda está pendente.

## Verificação técnica

Na pasta `apps/mobile`, execute os testes e a compilação.

```sh
npm test
npx playwright install webkit chromium
npm run test:ui
npm run ios:build
```

O teste de interface abre a versão de produção em WebKit a 390 px e Chromium a 320 px. Ele cobre cadastro, foto, retomada, tutorial, demonstrações, avisos, histórico, troca de carro, persistência no navegador e recusa de BLE fora do app. O teste de compilação confere os recursos web dentro do pacote.

O teste [audio.spec.ts](e2e/audio.spec.ts) simula a comunicação com os módulos nativos, incluindo permissão negada, gravação temporária, 16 rodadas de leitura e recuperação do áudio no histórico. Ele usa dados sintéticos no navegador. Para validar o som físico, repita a prévia e a coleta no iPhone.

Para testar a triagem com uma gravação real local, execute `VIGIA_AUDIO_TEST="/caminho/para/motor.m4a" npm run test:ui`. Os testes da interface abrem o arquivo localmente no WebKit e no Chromium. O teste de entrada pelo microfone usa a ponte de teste do navegador, sem acionar o microfone físico.

Usamos como referência a prévia pública de [90s Mazda fan-belt squeel and drive away.wav, de lonemonk](https://freesound.org/people/lonemonk/sounds/54188/), sob [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). O autor descreve um chiado na partida. O arquivo serviu para ajustar o detector, sem ser incluído no aplicativo. Não é uma validação independente de desgaste ou de ressecamento.

### Teste automático no iPhone

Em um iPhone 17 Pro, o [teste em duas etapas](e2e/ios/run.ts) passou com o SQLite local, a foto gerada, o reconhecimento de `ABC1234` pelo Vision e o tutorial 3D com pausa e repetição. Após reabrir o app, o teste conferiu a garagem, a manutenção e a comparação de dois check-ups simulados com 40 amostras cada. A câmera com uma placa física e a resposta tátil ainda precisam de verificação manual. A leitura real do Polo foi um teste separado.

Para repetir, use o iPhone já configurado para desenvolvimento. O teste usa a base separada `vigiatest`, sem consultar o adaptador ou abrir a câmera. Mantenha a mesma equipe e o mesmo identificador do app. Salve qualquer formulário em andamento antes de começar.

1. Em `apps/mobile`, execute `npm run ios:sync` e depois `npm run ios:test:bundle`.
2. No Xcode, no target **App**, acrescente `VIGIA_DEVICE_TEST` em **Build Settings → Active Compilation Conditions** apenas para **Debug**. Mantenha `DEBUG`.
3. Em **Product → Scheme → Edit Scheme → Run → Arguments**, adicione `--vigia-device-test` aos argumentos de inicialização. Execute no iPhone com **⌘R**. Aguarde **Teste concluído · SQLite consistente**.
4. Encerre a execução. Mantenha o primeiro argumento, acrescente `--reopen` em uma nova linha e execute novamente. Aguarde **Teste concluído · Registros de teste removidos**. Os relatórios ficam em `Library/Caches/vigia-check-create.json` e `Library/Caches/vigia-check-reopen.json` no contêiner do app. Confira os itens de OCR e WebGL nos relatórios, pois o teste também aceita preenchimento manual e ilustrações de contingência.
5. Remova os dois argumentos e a condição `VIGIA_DEVICE_TEST`. Execute `npm run ios:sync` para retirar os recursos de teste e use **⌘R** para voltar à versão normal, sem desinstalar o app.

<details>
<summary>Origem da imagem de apresentação</summary>

A [ilustração de abertura](public/vigia.webp) foi criada com a ferramenta integrada ImageGen no modo de geração de imagem. O tutorial usa modelos e animações Three.js próprios.

Prompt utilizado

> Photorealistic editorial car photo for the first screen of a premium automotive iPhone app. Square image. A single beautiful contemporary unbranded metallic silver hot hatch, five-door, smoked glass, precise dark alloy wheels, thin illuminated crisp white LED daytime running lights. Parked, front three-quarter view with nose pointing to the left. Full car, front and rear visible, centered across the middle of the picture, occupies 82% of width. Dark, dramatic modern architectural garage in deep petrol green and charcoal, clean diagonal shaft of soft daylight from an overhead opening, teal reflections across the concrete floor. Refined cinematic automotive photography, realistic rubber and satin paint detail. Negative space above and below, subtle dark foreground. No people, letters, readable plates, logos, text, borders, overlays or graphic elements.

</details>
