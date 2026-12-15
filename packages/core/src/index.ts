import "reflect-metadata";
import { applyDecorators, Module, type DynamicModule } from "@nestjs/common";
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE, NestFactory, RouterModule } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  DocumentBuilder,
  SwaggerModule,
} from "@nestjs/swagger";
import { PluginDatabase } from "@openrahat/plugin-sdk";
import { ZodSerializerInterceptor } from "nestjs-zod";
import { AuthGuard } from "./auth/auth.guard";
import { AuthService } from "./auth/auth.service";
import { MeController } from "./auth/me.controller";
import { Database } from "./database/database";
import { HealthController } from "./health.controller";
import { BadRequestShapeFilter, ErrorDto, ValidationErrorDto } from "./http/errors";
import { InputValidationPipe, UndeclaredInputGuard } from "./http/input";
import { MembersController } from "./members/members.controller";
import { MembersService } from "./members/members.service";
import { openApiDocument } from "./plugins/document";
import { InstalledPlugins } from "./plugins/installed";
import { loadPlugins } from "./plugins/load";
import { PluginsController } from "./plugins/plugins.controller";
import { PluginsService } from "./plugins/plugins.service";

export { runCli } from "./cli";
export { describePlugins } from "./plugins/manifest";
export { runPluginMigrations } from "./plugins/migrate";
export type { Me } from "./auth/me.schemas";
export type { CreatedMember, Member } from "./members/members.schemas";

const controllers = [HealthController, MeController, MembersController, PluginsController];

@Module({})
class CoreModule {
  static with(installed: InstalledPlugins): DynamicModule {
    return {
      module: CoreModule,
      imports: [
        // Each plugin's own module gets its own database, so none can inject another's.
        ...installed.plugins.map(({ id, module }) => ({
          module,
          providers: [{ provide: PluginDatabase, useValue: installed.connection(id) }],
        })),
        RouterModule.register(
          installed.plugins.map(({ id, module }) => ({ path: `plugins/${id}`, module })),
        ),
      ],
      controllers,
      providers: [
        { provide: InstalledPlugins, useValue: installed },
        Database,
        AuthService,
        MembersService,
        PluginsService,
        // Guards run in this order: who is calling, then whether the request is well formed.
        { provide: APP_GUARD, useClass: AuthGuard },
        { provide: APP_GUARD, useClass: UndeclaredInputGuard },
        { provide: APP_PIPE, useClass: InputValidationPipe },
        { provide: APP_FILTER, useClass: BadRequestShapeFilter },
        // Strips anything a response schema does not list.
        { provide: APP_INTERCEPTOR, useClass: ZodSerializerInterceptor },
      ],
    };
  }
}

/** Tags a plugin's routes and documents the answers the platform itself can give on them. */
function documentPlugins(installed: InstalledPlugins) {
  for (const plugin of installed.plugins) {
    for (const controller of installed.controllersOf(plugin)) {
      applyDecorators(
        ApiTags(plugin.id),
        ApiBearerAuth(),
        ApiBadRequestResponse({ type: ValidationErrorDto }),
        ApiUnauthorizedResponse({ type: ErrorDto }),
        ApiForbiddenResponse({ type: ErrorDto }),
        ApiNotFoundResponse({ type: ErrorDto }),
      )(controller);
    }
  }
}

interface AppOptions {
  title: string;
  /** The distribution's plugin list; each entry is checked before the app is built. */
  plugins?: readonly unknown[];
}

/** Builds the engine every distribution runs. Distributions add configuration, not copies. */
export async function createApp({
  title,
  plugins = [],
}: AppOptions): Promise<NestExpressApplication> {
  const installed = new InstalledPlugins(loadPlugins(plugins), controllers);
  documentPlugins(installed);
  const app = await NestFactory.create<NestExpressApplication>(CoreModule.with(installed));
  app.disable("x-powered-by");
  app.enableShutdownHooks();

  const config = new DocumentBuilder().setTitle(title).setVersion("0.1.0").addBearerAuth().build();
  SwaggerModule.setup(
    "docs",
    app,
    () => openApiDocument(app, config, CoreModule, installed.plugins),
    { jsonDocumentUrl: "openapi.json" },
  );
  return app;
}
