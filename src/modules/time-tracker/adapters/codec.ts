import { validateDocument } from '../domain/document'
import { StorageError, type Document, type PayloadValidator, coreValidators } from '../domain/model'
export class DocumentCodec {
  constructor(private validators: Readonly<Record<string,PayloadValidator>> = coreValidators) {}
  parse(content: string): Document {
    let value: unknown
    try { value=JSON.parse(content) } catch { throw new StorageError('invalid','O arquivo não contém JSON válido. Nenhum substituto foi criado.') }
    return validateDocument(value,this.validators)
  }
  encode(document: Document) { return JSON.stringify(validateDocument(document,this.validators)) }
}
