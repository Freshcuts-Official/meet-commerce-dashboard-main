import type { ProductFormErrors, ProductFormState } from "@/lib/productForm"

export interface StepProps {
  form: ProductFormState
  patch: (next: Partial<ProductFormState>) => void
  errors: ProductFormErrors
}
