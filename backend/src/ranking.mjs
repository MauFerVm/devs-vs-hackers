import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
} from "@aws-sdk/lib-dynamodb";

const SERVICE_NAME = "devs-vs-hackers-ranking";
const REGION = process.env.AWS_REGION || "us-east-1";
const TABLE_NAME = process.env.TABLE_NAME || "devs-vs-hackers-ranking";
const GSI_NAME = process.env.GSI_NAME || "LevelScoreIndex";

const TOP_LIMIT = 10;
const VALID_LEVELS = new Set(["1", "2", "3"]);
const VALID_RESULTS = new Set(["victory", "defeat"]);
const NICK_MIN_LENGTH = 2;
const NICK_MAX_LENGTH = 16;
const PLAYER_ID_PATTERN = /^[a-zA-Z0-9_-]{8,64}$/;
const MAX_SCORE = 999_999_999;

const ALLOWED_ORIGINS = (
  process.env.ALLOWED_ORIGINS ||
  "http://localhost:5173,http://localhost:4173,http://127.0.0.1:5173"
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
const ALLOWED_ORIGINS_SET = new Set(ALLOWED_ORIGINS);

// Clients initialized outside handler for execution-environment reuse.
const ddbClient = new DynamoDBClient({ region: REGION });
const docClient = DynamoDBDocumentClient.from(ddbClient, {
  marshallOptions: {
    removeUndefinedValues: true,
  },
});

class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "ValidationError";
    this.statusCode = 400;
  }
}

function writeLog(level, eventName, details = {}) {
  const payload = JSON.stringify({
    timestamp: new Date().toISOString(),
    level,
    service: SERVICE_NAME,
    event: eventName,
    ...details,
  });

  if (level === "ERROR") {
    console.error(payload);
  } else if (level === "WARN") {
    console.warn(payload);
  } else {
    console.log(payload);
  }
}

function getHeader(headers, targetName) {
  if (!headers || typeof headers !== "object") return "";
  const lower = targetName.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === lower && typeof value === "string") {
      return value.trim();
    }
  }
  return "";
}

function buildCorsHeaders(requestOrigin) {
  const resolvedOrigin = ALLOWED_ORIGINS_SET.has(requestOrigin)
    ? requestOrigin
    : ALLOWED_ORIGINS[0] || "http://localhost:5173";

  return {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": resolvedOrigin,
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,Accept",
    Vary: "Origin",
  };
}

function jsonResponse(statusCode, bodyObj, requestOrigin) {
  return {
    statusCode,
    headers: buildCorsHeaders(requestOrigin),
    body: JSON.stringify(bodyObj),
  };
}

function sanitizeNick(rawNick) {
  if (typeof rawNick !== "string") return "";
  return rawNick
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, NICK_MAX_LENGTH);
}

function normalizeItem(raw) {
  return {
    level: String(raw.level),
    playerId: String(raw.playerId),
    nick: String(raw.nick),
    score: Number(raw.score),
    result: raw.result === "victory" ? "victory" : "defeat",
    updatedAt: String(raw.updatedAt || ""),
  };
}

function sortRankingDesc(list) {
  return list.slice().sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return String(a.updatedAt || "").localeCompare(String(b.updatedAt || ""));
  });
}

function parseJsonBody(event) {
  if (event?.body === undefined || event?.body === null || event?.body === "") {
    throw new ValidationError("El cuerpo de la solicitud es obligatorio.");
  }

  if (typeof event.body === "object") {
    return event.body;
  }

  const rawText = event.isBase64Encoded
    ? Buffer.from(event.body, "base64").toString("utf8")
    : String(event.body);

  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new ValidationError("El cuerpo debe ser un objeto JSON valido.");
    }
    return parsed;
  } catch (err) {
    if (err instanceof ValidationError) throw err;
    throw new ValidationError("Formato JSON invalido en el cuerpo de la solicitud.");
  }
}

function validateSubmissionPayload(body) {
  const levelKey = String(body.level ?? "").trim();
  if (!VALID_LEVELS.has(levelKey)) {
    throw new ValidationError('Campo "level" invalido. Valores permitidos: "1", "2" o "3".');
  }

  const cleanPlayerId = String(body.playerId ?? "").trim();
  if (!PLAYER_ID_PATTERN.test(cleanPlayerId)) {
    throw new ValidationError(
      'Campo "playerId" invalido. Debe tener entre 8 y 64 caracteres alfanumericos, guiones o guiones bajos.'
    );
  }

  const cleanNick = sanitizeNick(body.nick);
  if (cleanNick.length < NICK_MIN_LENGTH) {
    throw new ValidationError(
      `Campo "nick" invalido. Debe tener entre ${NICK_MIN_LENGTH} y ${NICK_MAX_LENGTH} caracteres.`
    );
  }

  const rawScore =
    typeof body.score === "number"
      ? body.score
      : typeof body.score === "string" && body.score.trim() !== ""
        ? Number(body.score)
        : Number.NaN;

  if (
    !Number.isFinite(rawScore) ||
    !Number.isInteger(rawScore) ||
    rawScore <= 0 ||
    rawScore > MAX_SCORE
  ) {
    throw new ValidationError(
      `Campo "score" invalido. Debe ser un numero entero mayor a 0 y menor o igual a ${MAX_SCORE}.`
    );
  }
  const numericScore = rawScore;

  if (body.result !== undefined && !VALID_RESULTS.has(body.result)) {
    throw new ValidationError(
      'Campo "result" invalido. Valores permitidos: "victory" o "defeat".'
    );
  }
  const normalizedResult = body.result === "victory" ? "victory" : "defeat";

  return {
    levelKey,
    cleanPlayerId,
    cleanNick,
    numericScore,
    normalizedResult,
  };
}

async function queryTopByLevel(levelKey) {
  const { Items = [] } = await docClient.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      IndexName: GSI_NAME,
      KeyConditionExpression: "#level = :level",
      ExpressionAttributeNames: {
        "#level": "level",
      },
      ExpressionAttributeValues: {
        ":level": levelKey,
      },
      ScanIndexForward: false,
      Limit: TOP_LIMIT,
    })
  );

  return sortRankingDesc(Items.map(normalizeItem)).slice(0, TOP_LIMIT);
}

export const handler = async (event, context) => {
  const startTime = Date.now();
  const method = String(
    event?.requestContext?.http?.method || event?.httpMethod || ""
  ).toUpperCase();
  const rawPath = String(event?.rawPath || event?.path || "");
  const requestId =
    event?.requestContext?.requestId || context?.awsRequestId || "local";
  const requestOrigin = getHeader(event?.headers, "origin");

  try {
    if (method === "OPTIONS") {
      return {
        statusCode: 204,
        headers: buildCorsHeaders(requestOrigin),
        body: "",
      };
    }

    const isRankingRoute =
      rawPath === "/ranking" || rawPath.endsWith("/ranking");
    if (!isRankingRoute) {
      writeLog("WARN", "route_not_found", {
        requestId,
        method,
        path: rawPath,
        statusCode: 404,
        durationMs: Date.now() - startTime,
      });
      return jsonResponse(
        404,
        { error: "Ruta no encontrada." },
        requestOrigin
      );
    }

    if (method === "GET") {
      const levelKey = String(
        event?.queryStringParameters?.level ?? ""
      ).trim();

      if (!VALID_LEVELS.has(levelKey)) {
        throw new ValidationError(
          'Parametro "level" obligatorio. Valores permitidos: "1", "2" o "3".'
        );
      }

      const items = await queryTopByLevel(levelKey);

      writeLog("INFO", "ranking_fetched", {
        requestId,
        method,
        path: rawPath,
        gameLevel: levelKey,
        count: items.length,
        statusCode: 200,
        durationMs: Date.now() - startTime,
      });

      return jsonResponse(
        200,
        {
          level: levelKey,
          count: items.length,
          items,
        },
        requestOrigin
      );
    }

    if (method === "POST") {
      const body = parseJsonBody(event);
      const {
        levelKey,
        cleanPlayerId,
        cleanNick,
        numericScore,
        normalizedResult,
      } = validateSubmissionPayload(body);

      const candidateItem = {
        level: levelKey,
        playerId: cleanPlayerId,
        nick: cleanNick,
        score: numericScore,
        result: normalizedResult,
        updatedAt: new Date().toISOString(),
      };

      let updated = false;
      let savedItem = null;

      try {
        await docClient.send(
          new PutCommand({
            TableName: TABLE_NAME,
            Item: candidateItem,
            ConditionExpression:
              "attribute_not_exists(#score) OR :newScore > #score",
            ExpressionAttributeNames: {
              "#score": "score",
            },
            ExpressionAttributeValues: {
              ":newScore": numericScore,
            },
          })
        );
        updated = true;
        savedItem = candidateItem;
      } catch (err) {
        if (err?.name === "ConditionalCheckFailedException") {
          updated = false;
          const existing = await docClient.send(
            new GetCommand({
              TableName: TABLE_NAME,
              Key: {
                level: levelKey,
                playerId: cleanPlayerId,
              },
            })
          );
          savedItem = existing.Item ? normalizeItem(existing.Item) : null;
        } else {
          throw err;
        }
      }

      const queriedTop = await queryTopByLevel(levelKey);
      const items =
        updated && savedItem
          ? sortRankingDesc([
              ...queriedTop.filter(
                (entry) => entry.playerId !== savedItem.playerId
              ),
              savedItem,
            ]).slice(0, TOP_LIMIT)
          : queriedTop;

      writeLog("INFO", "ranking_submitted", {
        requestId,
        method,
        path: rawPath,
        gameLevel: levelKey,
        playerId: cleanPlayerId,
        score: numericScore,
        result: normalizedResult,
        updated,
        statusCode: 200,
        durationMs: Date.now() - startTime,
      });

      return jsonResponse(
        200,
        {
          updated,
          item: savedItem,
          items,
        },
        requestOrigin
      );
    }

    writeLog("WARN", "method_not_allowed", {
      requestId,
      method,
      path: rawPath,
      statusCode: 405,
      durationMs: Date.now() - startTime,
    });

    return jsonResponse(
      405,
      { error: `Metodo ${method || "UNKNOWN"} no permitido.` },
      requestOrigin
    );
  } catch (err) {
    if (err instanceof ValidationError) {
      writeLog("WARN", "ranking_validation_failed", {
        requestId,
        method,
        path: rawPath,
        reason: err.message,
        statusCode: err.statusCode,
        durationMs: Date.now() - startTime,
      });
      return jsonResponse(
        err.statusCode,
        { error: err.message },
        requestOrigin
      );
    }

    writeLog("ERROR", "ranking_internal_error", {
      requestId,
      method,
      path: rawPath,
      errorName: err?.name || "Error",
      errorMessage: err?.message || "Unexpected error",
      awsHttpStatusCode: err?.$metadata?.httpStatusCode,
      durationMs: Date.now() - startTime,
    });

    // Re-throw unhandled internal errors so AWS/Lambda Errors increments and triggers LambdaErrorAlarm.
    throw err;
  }
};
