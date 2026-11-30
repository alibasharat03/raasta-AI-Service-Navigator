import { z } from "zod";
export const languageSchema = z.enum(["en", "ur", "roman"]);
export const serviceSchema = z.enum(["cnic", "passport", "domicile"]);
const key = z
  .string()
  .regex(/^[a-z][a-zA-Z0-9_-]{0,63}$/)
  .refine(
    (v) => !["constructor", "prototype", "__proto__"].includes(v),
    "Reserved key",
  );
const translated = z
  .object({
    en: z.string().min(1).max(1000),
    ur: z.string().min(1).max(1000),
    roman: z.string().min(1).max(1000),
  })
  .strict();
const when = z.object({ field: key, eq: z.string().max(100) }).strict();
export const specSchema = z
  .object({
    title: translated,
    description: translated,
    educational: z.boolean(),
    questions: z
      .array(
        z
          .object({
            id: key,
            label: translated,
            options: z
              .array(
                z
                  .object({ value: z.string().max(100), label: translated })
                  .strict(),
              )
              .min(2)
              .max(20),
            when: when.optional(),
          })
          .strict(),
      )
      .min(1)
      .max(30),
    requirements: z
      .array(
        z
          .object({
            id: key,
            label: translated,
            required: z.boolean(),
            sourceKey: key,
            when: when.optional(),
            keywords: z.array(z.string().max(80)).max(20),
          })
          .strict(),
      )
      .min(1)
      .max(40),
    steps: z
      .array(
        z
          .object({
            id: key,
            title: translated,
            body: translated,
            sourceKey: key,
          })
          .strict(),
      )
      .min(1)
      .max(20),
    blockers: z.array(z.object({ when, message: translated }).strict()).max(20),
    sourceKeys: z.array(key).min(1).max(10),
    officialUrl: z.string().url().max(1000),
    feeNote: translated,
    timingNote: translated,
  })
  .strict()
  .superRefine((s, ctx) => {
    if (!s.requirements.some((r) => r.required))
      ctx.addIssue({
        code: "custom",
        message: "At least one mandatory requirement is needed",
      });
    for (const collection of ["questions", "requirements", "steps"]) {
      const ids = s[collection].map((x) => x.id);
      if (new Set(ids).size !== ids.length)
        ctx.addIssue({
          code: "custom",
          message: `Duplicate ${collection} IDs`,
        });
    }
    const known = new Map(s.questions.map((q) => [q.id, q]));
    for (const q of s.questions) {
      if (new Set(q.options.map((o) => o.value)).size !== q.options.length)
        ctx.addIssue({
          code: "custom",
          message: "Duplicate question option values",
        });
      if (
        q.when &&
        !s.questions
          .slice(0, s.questions.indexOf(q))
          .some((p) => p.id === q.when.field)
      )
        ctx.addIssue({
          code: "custom",
          message: "Question condition must reference an earlier question",
        });
    }
    for (const item of [...s.questions, ...s.requirements, ...s.blockers]) {
      if (
        item.when &&
        !known
          .get(item.when.field)
          ?.options.some((o) => o.value === item.when.eq)
      )
        ctx.addIssue({
          code: "custom",
          message: "Condition references an unknown question/option",
        });
    }
    for (const item of [...s.requirements, ...s.steps])
      if (!s.sourceKeys.includes(item.sourceKey))
        ctx.addIssue({
          code: "custom",
          message: "Each claim must reference a declared source",
        });
  });
export const answerSchema = z
  .object({
    questionId: key,
    value: z.string().max(100),
    revision: z.number().int().nonnegative(),
  })
  .strict();
export function parse(schema, body) {
  return schema.parse(body);
}
