import { Field, Int, ObjectType, registerEnumType } from '@nestjs/graphql'

export enum StepUpMethod {
  app = 'app',
  sim = 'sim',
}

export enum StepUpCheckStatus {
  pending = 'pending',
  confirmed = 'confirmed',
  denied = 'denied',
  expired = 'expired',
}

registerEnumType(StepUpMethod, { name: 'StepUpMethod' })
registerEnumType(StepUpCheckStatus, { name: 'StepUpCheckStatus' })

@ObjectType('StepUpStart')
export class StepUpStart {
  @Field()
  authReqId!: string

  @Field(() => StepUpMethod)
  method!: StepUpMethod

  @Field({ nullable: true })
  verificationCode?: string

  @Field(() => Int)
  interval!: number

  @Field(() => Int)
  expiresIn!: number
}

@ObjectType('StepUpSession')
export class StepUpSession {
  @Field(() => Boolean)
  required!: boolean

  @Field(() => Boolean)
  unlocked!: boolean

  @Field(() => Int, {
    nullable: true,
    description: 'Seconds until the session locks again.',
  })
  expiresIn?: number
}
