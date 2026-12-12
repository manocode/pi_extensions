export abstract class Singleton<T> {
  private static instances = new Map<string, any>();

  static get instance(): T {
    const className = this.name;
    let instance = this.instances.get(className);
    if (!instance) {
      // This is a hack for TypeScript since we don't have the constructor
      // In a real scenario, we'd use a factory or a defined constructor
      instance = new (this as any)();
      this.instances.set(className, instance);
    }
    return instance;
  }
}
