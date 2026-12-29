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
- **Leitura real** tenta coletar RPM, velocidade, temperatura do líquido de arrefecimento, tensão da central, STFT e LTFT do banco 1 e códigos armazenados. O app usa uma lista fixa de comandos. Os comandos AT identificam e configuram o leitor. Só há consultas OBD2 dos modos 01 e 03. O app não apaga falhas, programa módulos ou aciona atuadores.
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
