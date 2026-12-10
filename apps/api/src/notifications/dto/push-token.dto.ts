import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export class PushTokenDto {
  @IsString()
  @MaxLength(200)
  @Matches(/^Expo(nent)?PushToken\[[^\]]+\]$/, {
    message: 'Not an Expo push token',
  })
  token!: string;

  @IsOptional()
  @IsIn(['android', 'ios'])
  platform?: 'android' | 'ios';
}

export class NotificationPreferencesDto {
  @IsArray()
  @ArrayMaxSize(10)
  @IsIn(['like', 'comment', 'reply', 'rating', 'tried'], { each: true })
  mutedTypes!: ('like' | 'comment' | 'reply' | 'rating' | 'tried')[];
}
