export interface FieldError {
  field: string
  message: string
}

export interface ErrorResponse {
  code: string
  message: string
  fieldErrors?: FieldError[]
}

export function invalidRequestError(): ErrorResponse {
  return {
    code: 'VALIDATION_ERROR',
    message: 'Некорректный запрос',
  }
}
