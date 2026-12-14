// Plugin authors cannot know each other's class names, so two plugins may well use the same ones.
import "reflect-metadata";
import SwaggerParser from "@apidevtools/swagger-parser";
import { Body, Controller, Module, Post, type Type } from "@nestjs/common";
import { NestFactory, RouterModule } from "@nestjs/core";
import { DocumentBuilder, type OpenAPIObject } from "@nestjs/swagger";
import { createZodDto, ZodResponse } from "nestjs-zod";
import type { OpenAPIV3 } from "openapi-types";
import { z } from "zod";
import { openApiDocument } from "../src/plugins/document";

function moduleWith(field: string): Type {
  class ItemDto extends createZodDto(z.strictObject({ [field]: z.string() })) {}

  @Controller()
  class ItemsController {
    @Post()
    @ZodResponse({ status: 201, type: ItemDto })
    create(@Body() body: ItemDto) {
      return body;
    }
  }

  @Module({ controllers: [ItemsController] })
  class ItemsModule {}
  return ItemsModule;
}

it("documents each plugin's own shapes, even under the same class names", async () => {
  const plugins = ["first", "second"].map((id) => ({ id, module: moduleWith(`of_${id}`) }));

  @Module({
    imports: [
      ...plugins.map(({ module }) => module),
      RouterModule.register(plugins.map(({ id, module }) => ({ path: `plugins/${id}`, module }))),
    ],
  })
  class Root {}

  const app = await NestFactory.create(Root, { logger: false });
  const document: OpenAPIObject = openApiDocument(app, new DocumentBuilder().build(), Root, plugins);
  await app.close();

  const valid = document as unknown as OpenAPIV3.Document;
  await SwaggerParser.validate(structuredClone(valid));
  const { paths } = (await SwaggerParser.dereference(structuredClone(valid))) as OpenAPIV3.Document;
  for (const { id } of plugins) {
    const operation = paths[`/plugins/${id}`]?.post;
    const request = operation?.requestBody as OpenAPIV3.RequestBodyObject;
    const response = operation?.responses["201"] as OpenAPIV3.ResponseObject;
    for (const body of [request, response]) {
      expect(body.content?.["application/json"]?.schema).toHaveProperty(["properties", `of_${id}`]);
    }
  }
});
