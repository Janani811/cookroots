import { Equals } from 'class-validator';

export class DeleteAccountDto {
  @Equals('DELETE', { message: 'Type DELETE to confirm' })
  confirm!: string;
}
