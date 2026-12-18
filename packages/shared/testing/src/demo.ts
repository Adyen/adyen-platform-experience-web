import type { Core } from '@integration-components/core';
import type { HttpHandler } from 'msw';

export interface DemoScenario {
    label?: string;
    description?: string;
    create(core: Core): { mount(target: Element): void; remove(): void };
    loadHandlers(refresh: () => void): Promise<HttpHandler[]>;
}

export type DemoScenarios = { default: DemoScenario } & Record<string, DemoScenario>;
