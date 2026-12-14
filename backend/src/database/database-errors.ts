import {
  ArgumentsHost,
  Catch,
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { BaseExceptionFilter } from "@nestjs/core";
import { Prisma } from "../generated/prisma/client";

@Catch(Prisma.PrismaClientKnownRequestError)
export class DatabaseErrors extends BaseExceptionFilter {
  catch(error: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    if (error.code === "P2002") {
      super.catch(
        new ConflictException("A record with those details already exists."),
        host,
      );
    } else if (error.code === "P2025") {
      super.catch(
        new NotFoundException("This record could not be found."),
        host,
      );
    } else if (error.code === "P2003") {
      super.catch(
        new UnprocessableEntityException(
          "The associated record is unavailable.",
        ),
        host,
      );
    } else {
      super.catch(error, host);
    }
  }
}
