import type { Core } from '@integration-components/core';
import type { HttpHandler } from 'msw';

export interface DemoScenario {
    label?: string;
    description?: string;
    /** The optional identity is shared by a loader and its mounted views until the last unmount. */
    create(core: Core, journey?: object): { mount(target: Element): void; remove(): void };
    loadHandlers(refresh: () => void, journey?: object): Promise<HttpHandler[]>;
}

export type DemoScenarios = { default: DemoScenario } & Record<string, DemoScenario>;
