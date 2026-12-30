import { z } from "zod";

const nonNegativeInt = z.coerce.number().finite().min(0).transform((v) => Math.round(v));

export const dailyRevenueSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  totalRevenue: nonNegativeInt,
  onlineRevenue: nonNegativeInt,
  cashRevenue: nonNegativeInt,
  note: z.string().max(240).optional(),
});

export const itemSalesUpdateSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  fullSales: z.record(z.string().min(1), nonNegativeInt),
  halfSales: z.record(z.string().min(1), nonNegativeInt),
});

export const addVariableExpenseSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  categoryKey: z.string().min(1).max(60),
  categoryName: z.string().min(1).max(80),
  amount: nonNegativeInt,
  note: z.string().max(200).optional(),
  receiptUrl: z
    .string()
    .max(600_000, "Bill image is too large. Please try a smaller photo.")
    .refine(
      (v) => v.startsWith("data:image/jpeg;base64,") || v.startsWith("data:image/webp;base64,") || v.startsWith("data:image/png;base64,"),
      "Invalid image format."
    )
    .optional(),
});

export const setVariableCategoryTotalSchema = z.object({
  categoryKey: z.string().min(1).max(60),
  categoryName: z.string().min(1).max(80),
  amount: nonNegativeInt,
});

export const updateFixedCostSchema = z.object({
  key: z.string().min(1).max(60),
  amount: nonNegativeInt,
  note: z.string().max(200).optional(),
});

export const addFixedCostPaymentSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  fixedCostKey: z.string().min(1).max(60),
  fixedCostName: z.string().min(1).max(80),
  amount: nonNegativeInt.refine((v) => v > 0, "Amount must be greater than 0"),
  note: z.string().max(200).optional(),
});

export const setAttendanceSchema = z.object({
  staffKey: z.string().min(1).max(60),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: z.enum(["present", "shop_leave", "self_leave"]),
});

export const createWeekSchema = z.object({
  weekStartDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const menuItemSchema = z.object({
  code: z.string().trim().min(1).max(8).transform((s) => s.toUpperCase()),
  name: z.string().trim().min(1).max(60),
  halfPrice: nonNegativeInt,
  fullPrice: nonNegativeInt,
  active: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).default(0),
});

export const fixedCostTemplateSchema = z.object({
  key: z.string().trim().min(1).max(60),
  name: z.string().trim().min(1).max(60),
  period: z.enum(["monthly", "daily", "weekly"]),
  count: z.coerce.number().finite().min(0).max(31),
  rate: nonNegativeInt,
  includeInWeekly: z.boolean().default(true),
  weeklyLabel: z.string().trim().max(60).optional(),
  sortOrder: z.coerce.number().int().min(0).default(0),
});

export const variableCategorySchema = z.object({
  key: z.string().trim().min(1).max(60),
  name: z.string().trim().min(1).max(60),
  sortOrder: z.coerce.number().int().min(0).default(0),
});

export const supplyItemSchema = z.object({
  id: z.string().trim().min(1).max(80),
  group: z.enum(["maligai", "essence"]),
  name: z.string().trim().min(1).max(80),
  tamilName: z.string().trim().max(80).optional(),
  quantity: z.string().trim().min(1).max(40),
  unit: z.string().trim().max(30).optional(),
  price: z.coerce.number().finite().min(0).optional(),
  note: z.string().trim().max(120).optional(),
  checked: z.boolean().default(false),
  sortOrder: z.coerce.number().int().min(0).default(0),
});

export const investmentEntrySchema = z.object({
  id: z.string().trim().min(1).max(80),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  type: z.enum(["initial", "improvement"]),
  category: z.string().trim().min(1).max(60),
  title: z.string().trim().min(1).max(100),
  amount: nonNegativeInt.refine((v) => v > 0, "Amount must be greater than 0"),
  note: z.string().trim().max(240).optional(),
});

export const updateSettingsSchema = z.object({
  businessName: z.string().trim().min(1).max(80).optional(),
  menuItems: z.array(menuItemSchema).optional(),
  fixedCostTemplates: z.array(fixedCostTemplateSchema).optional(),
  variableCategories: z.array(variableCategorySchema).optional(),
  supplyItems: z.array(supplyItemSchema).optional(),
  investments: z.array(investmentEntrySchema).optional(),
});
