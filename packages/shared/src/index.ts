import type {
  CableEnd,
  Command,
  CommandError,
  DeviceKind,
  DispatchResult,
  Hint,
  HintLevel,
  NetworkInfo,
  PrinterInfo,
  RouterInfo,
  SaveGame,
  TesterKind,
  ToolKind,
  VisibleBrowser,
  VisibleState,
  VisibleTerminal,
  WaitingOnt,
  WaitingPage,
  WaitingPing,
  WaitingPrinter,
} from '@netfixr/engine'
import { z } from 'zod'

/**
 * Schemas of everything that crosses the network. `satisfies` ties them to the engine's types, and
 * strict objects make an unexpected field, such as leaked hidden state, an error.
 */

const id = z.string().min(1).max(100)
const endIndex = z.union([z.literal(0), z.literal(1)])
const address = z.string().max(50)
const portRef = z.strictObject({ deviceId: id, portId: id })

const systemSchema = z.enum(['windows', 'linux'])

const waitingOntSchema = z.strictObject({
  deviceId: id,
  phase: z.enum(['starting', 'registering']),
}) satisfies z.ZodType<WaitingOnt>

const waitingPingSchema = z.strictObject({
  deviceId: id,
  phase: z.enum(['nextPacket', 'noNeighbour', 'noAnswer']),
  sent: z.int().min(0),
}) satisfies z.ZodType<WaitingPing>

const waitingPageSchema = z.strictObject({
  deviceId: id,
  phase: z.literal('sendingPage'),
  printed: z.int().min(0),
}) satisfies z.ZodType<WaitingPage>

const waitingPrinterSchema = z.strictObject({
  deviceId: id,
  phase: z.literal('warmingUp'),
  starts: z.int().min(0),
}) satisfies z.ZodType<WaitingPrinter>

const hintLevelSchema = z.union([z.literal(1), z.literal(2)]) satisfies z.ZodType<HintLevel>

export const commandSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('move'), roomId: id }),
  z.strictObject({ type: z.literal('plugCable'), cableId: id, end: endIndex, port: portRef }),
  z.strictObject({ type: z.literal('unplugCable'), cableId: id, end: endIndex }),
  z.strictObject({ type: z.literal('pressPower'), deviceId: id }),
  z.strictObject({ type: z.enum(['shutDown', 'restart']), deviceId: id }),
  z.strictObject({ type: z.literal('startSystem'), deviceId: id, system: systemSchema }),
  z.strictObject({ type: z.literal('runTerminal'), deviceId: id, input: z.string().max(500) }),
  z.strictObject({ type: z.literal('interrupt'), deviceId: id }),
  z.strictObject({ type: z.literal('saveFile'), deviceId: id, text: z.string().max(5000) }),
  z.strictObject({ type: z.literal('closeEditor'), deviceId: id }),
  z.strictObject({
    type: z.literal('configureNetwork'),
    deviceId: id,
    automatic: z.boolean(),
    ip: address,
    mask: address,
    gateway: address,
    preferredDns: address,
    alternateDns: address,
  }),
  z.strictObject({ type: z.literal('configurePrinter'), deviceId: id, address }),
  z.strictObject({
    type: z.enum(['removePrinter', 'printTestPage', 'discardPages']),
    deviceId: id,
  }),
  z.strictObject({ type: z.literal('browse'), deviceId: id, address: z.string().max(200) }),
  z.strictObject({
    type: z.literal('configureRouter'),
    deviceId: id,
    ip: address,
    mask: address,
    dhcp: z.boolean(),
    first: address,
    last: address,
    reservations: z.array(z.strictObject({ mac: address, ip: address })).max(100),
  }),
  waitingOntSchema.extend({ type: z.literal('advanceOnt') }),
  waitingPingSchema.extend({ type: z.literal('advancePing') }),
  waitingPageSchema.extend({ type: z.literal('advancePrinting') }),
  waitingPrinterSchema.extend({ type: z.literal('finishWarmUp') }),
  z.strictObject({ type: z.literal('placeTool'), toolId: id }),
  z.strictObject({ type: z.literal('packTool'), toolId: id }),
  z.strictObject({
    type: z.literal('callTechnician'),
    port: portRef,
    fault: z.enum(['brokenWire', 'shortCircuit', 'swappedWires']),
  }),
  z.strictObject({ type: z.literal('askHint'), level: hintLevelSchema }),
]) satisfies z.ZodType<Command>

const commandErrorSchema = z.enum([
  'unknownRoom',
  'notHere',
  'endAlreadyPlugged',
  'endNotPlugged',
  'captiveEnd',
  'wrongConnector',
  'portOccupied',
  'noPowerButton',
  'nothingHappens',
  'poweredOff',
  'notAComputer',
  'emptyInput',
  'commandRunning',
  'wrongDiagnosis',
  'permissionDenied',
  'invalidIp',
  'invalidMask',
  'reservedIp',
  'invalidGateway',
  'invalidDns',
  'invalidRange',
  'invalidMac',
  'invalidReservation',
]) satisfies z.ZodType<CommandError>

const networkInfoSchema = z.strictObject({
  mac: z.string(),
  automatic: z.boolean(),
  ip: z.string(),
  mask: z.string(),
  gateway: z.string(),
  dns: z.array(z.string()),
  status: z.enum(['connected', 'noInternet', 'disconnected', 'conflict']),
}) satisfies z.ZodType<NetworkInfo>

const terminalSchema = z.strictObject({
  entries: z.array(
    z.strictObject({
      prompt: z.string(),
      input: z.string(),
      output: z.array(z.string()),
      clear: z.literal(true).optional(),
    }),
  ),
  prompt: z.string(),
  files: z.strictObject({ directory: z.string(), paths: z.array(z.string()) }).optional(),
  editor: z
    .strictObject({
      path: z.string(),
      text: z.string(),
      isNew: z.boolean(),
      writable: z.boolean(),
    })
    .optional(),
  running: z.literal(true).optional(),
}) satisfies z.ZodType<VisibleTerminal>

const routerInfoSchema = z.strictObject({
  online: z.boolean(),
  internetIp: z.string(),
  ip: z.string(),
  mask: z.string(),
  dhcp: z.strictObject({ enabled: z.boolean(), first: z.string(), last: z.string() }),
  devices: z.array(
    z.strictObject({
      mac: z.string(),
      name: z.string(),
      ip: z.string(),
      automatic: z.boolean(),
    }),
  ),
  reservations: z.array(z.strictObject({ mac: z.string(), ip: z.string() })),
}) satisfies z.ZodType<RouterInfo>

const browserSchema = z.strictObject({
  address: z.string(),
  page: z.discriminatedUnion('type', [
    z.strictObject({ type: z.literal('website'), host: z.string() }),
    z.strictObject({ type: z.literal('search'), query: z.string() }),
    z.strictObject({ type: z.literal('router'), label: z.string(), settings: routerInfoSchema }),
    z.strictObject({ type: z.literal('printer'), label: z.string(), network: networkInfoSchema }),
    z.strictObject({
      type: z.literal('error'),
      host: z.string(),
      reason: z.enum([
        'offline',
        'noNameServer',
        'unknownName',
        'timedOut',
        'unreachable',
        'refused',
      ]),
    }),
  ]),
}) satisfies z.ZodType<VisibleBrowser>

const printerInfoSchema = z.strictObject({
  address: z.string(),
  status: z.enum(['ready', 'offline']),
  waiting: z.int().min(0),
}) satisfies z.ZodType<PrinterInfo>

const cableEndSchema = portRef.nullable() satisfies z.ZodType<CableEnd>

const testerKindSchema = z.enum(['testerMain', 'testerRemote']) satisfies z.ZodType<TesterKind>

const toolKindSchema = z.enum([
  ...testerKindSchema.options,
  'laptop',
  'patchCable',
]) satisfies z.ZodType<ToolKind>

const deviceKindSchema = z.enum([
  'workstation',
  'laptop',
  'wallSocket',
  'patchPanel',
  'switch',
  'router',
  'fibreEntry',
  'ont',
  'printer',
  'powerOutlet',
  'powerStrip',
  'ups',
  ...testerKindSchema.options,
]) satisfies z.ZodType<DeviceKind>

const hintSchema = z.strictObject({
  stepId: id,
  level: hintLevelSchema,
}) satisfies z.ZodType<Hint>

export const visibleStateSchema = z.strictObject({
  rooms: z.array(z.strictObject({ id })),
  currentRoomId: id,
  devices: z.array(
    z.strictObject({
      id,
      kind: deviceKindSchema,
      label: z.string(),
      sticker: z.string().optional(),
      ports: z.array(
        z.strictObject({
          id,
          label: z.string(),
          connector: z.enum(['rj45', 'sc', 'inlet', 'captive', 'schuko', 'c13']),
          led: z.enum(['off', 'idle', 'light', 'busy']).nullable(),
          occupied: z.boolean(),
        }),
      ),
      powerLight: z.enum(['off', 'on', 'battery']).nullable(),
      powerButton: z.boolean(),
      rocker: z.enum(['on', 'off']).nullable(),
      desktop: z
        .strictObject({
          system: systemSchema,
          otherSystem: systemSchema.optional(),
          terminal: terminalSchema,
          network: networkInfoSchema,
          browser: browserSchema.optional(),
          printer: printerInfoSchema.optional(),
          starts: z.int(),
        })
        .optional(),
      panel: z.strictObject({ network: networkInfoSchema, starts: z.int() }).optional(),
      routerPage: routerInfoSchema.optional(),
      printedPages: z.array(z.string()).optional(),
      ont: z.enum(['starting', 'registering', 'online', 'lost']).optional(),
      lamps: z.array(z.boolean()).length(8).optional(),
    }),
  ),
  cables: z.array(
    z.strictObject({
      id,
      kind: z.enum(['patch', 'fibre', 'power', 'cord']),
      spare: z.literal(true).optional(),
      ends: z.tuple([cableEndSchema, cableEndSchema]),
    }),
  ),
  tools: z.array(
    z.strictObject({
      id,
      kind: toolKindSchema,
      label: z.string().nullable(),
      roomId: id.nullable(),
    }),
  ),
  waiting: z.array(
    z.union([waitingOntSchema, waitingPingSchema, waitingPageSchema, waitingPrinterSchema]),
  ),
  hint: hintSchema.optional(),
}) satisfies z.ZodType<VisibleState>

export const dispatchResultSchema = z.strictObject({
  view: visibleStateSchema,
  error: commandErrorSchema.optional(),
}) satisfies z.ZodType<DispatchResult>

export const checkResultSchema = z.strictObject({ solved: z.boolean() })

export const saveGameSchema = z.strictObject({
  engineVersion: z.int(),
  scenarioId: id,
  scenarioVersion: z.int(),
  officeVersion: z.int(),
  seed: z.int(),
  log: z.array(commandSchema),
}) satisfies z.ZodType<SaveGame>

export const createSessionRequestSchema = z.strictObject({ scenarioId: id })

export const createSessionResponseSchema = z.strictObject({
  sessionId: id,
  view: visibleStateSchema,
})

/** Failures of the transport, as opposed to commands the game itself refused. */
export const apiErrorSchema = z.strictObject({
  error: z.enum(['invalidRequest', 'unknownScenario', 'unknownSession', 'notFound', 'internal']),
})

export type ApiError = z.infer<typeof apiErrorSchema>
