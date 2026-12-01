import {
  trigger,
  state,
  style,
  transition,
  animate,
} from "@angular/animations";
import { Component, Input } from "@angular/core";
import { FormArray, FormControl, FormGroup } from "@angular/forms";
@Component({
  selector: "app-reactive-form",
  templateUrl: "./reactive-form.component.html",
  styleUrls: ["./reactive-form.component.scss"],
  standalone: false,
  animations: [
    trigger("slide", [
      state("void", style({ transform: "translateY(-20%)", opacity: 0 })),
      state("*", style({ transform: "translateY(0%)", opacity: 1 })),
      transition("void => *", animate("100ms")),
      transition("* => void", animate("100ms")),
    ]),
  ],
})
export class ReactiveFormComponent {
  @Input()
  formGroup!: FormGroup;
  @Input()
  schema: Record<string, any> | null = null;
  controlExpendMap: Map<string, boolean> = new Map<string, boolean>();

  getFormControls(formGroup: FormGroup): string[] {
    return Object.keys(formGroup.controls);
  }

  getSchemaProp(controlName: string): any {
    return this.schema ? this.schema[controlName] : null;
  }

  getChildSchema(controlName: string): Record<string, any> | null {
    const prop = this.getSchemaProp(controlName);
    return prop && prop.properties ? prop.properties : null;
  }

  getChoices(controlName: string): any[] | null {
    const prop = this.getSchemaProp(controlName);
    const choices = prop?.enum || prop?.choices;
    return Array.isArray(choices) && choices.length > 0 ? choices : null;
  }

  getDescription(controlName: string): string {
    return this.getSchemaProp(controlName)?.description || "";
  }

  getHintText(controlName: string): string {
    const prop = this.getSchemaProp(controlName);
    if (!prop) return "";
    const parts: string[] = [];
    if (prop.description) {
      parts.push(prop.description);
    }
    const constraints: string[] = [];
    const choices = this.getChoices(controlName);
    if (choices) {
      constraints.push(`Allowed: ${choices.join(", ")}`);
    }
    if (prop.minimum !== undefined && prop.minimum !== null) {
      constraints.push(`Min: ${prop.minimum}`);
    }
    if (prop.maximum !== undefined && prop.maximum !== null) {
      constraints.push(`Max: ${prop.maximum}`);
    }
    if (prop.nullable) {
      constraints.push("Optional");
    }
    if (constraints.length > 0) {
      parts.push(`(${constraints.join(" | ")})`);
    }
    return parts.join(" ");
  }

  getMin(controlName: string): number | null {
    const min = this.getSchemaProp(controlName)?.minimum;
    return typeof min === "number" ? min : null;
  }

  getMax(controlName: string): number | null {
    const max = this.getSchemaProp(controlName)?.maximum;
    return typeof max === "number" ? max : null;
  }

  getStep(controlName: string): string | null {
    const type = this.getSchemaProp(controlName)?.type;
    if (type === "integer") return "1";
    if (type === "number") return "any";
    return null;
  }

  getControlType(control: FormControl | FormGroup): string {
    if (control instanceof FormGroup) {
      return "group";
    }

    if (control instanceof FormArray) {
      return "array";
    }

    return "control";
  }

  valueTypeNumber(control: FormControl, controlName?: string): boolean {
    const schemaType = controlName ? this.getSchemaProp(controlName)?.type : null;
    if (schemaType === "integer" || schemaType === "number") {
      return true;
    }
    return typeof control?.value === "number";
  }

  valueTypeBoolean(control: FormControl, controlName?: string): boolean {
    const schemaType = controlName ? this.getSchemaProp(controlName)?.type : null;
    if (schemaType === "boolean") {
      return true;
    }
    return typeof control?.value === "boolean";
  }

  getErrorMessage(control: FormControl): string {
    if (!control?.errors) return "Invalid input format";
    if (control.errors["required"]) return "This field is required";
    if (control.errors["min"]) {
      return `Minimum value is ${control.errors["min"].min}`;
    }
    if (control.errors["max"]) {
      return `Maximum value is ${control.errors["max"].max}`;
    }
    if (control.errors["invalidChoice"]) {
      return `Allowed values: ${control.errors["invalidChoice"].allowed.join(", ")}`;
    }
    if (control.errors["pattern"]) return "Invalid number format";
    return "Invalid input format";
  }

  getFormArrayControls(formArray: FormArray): string[] {
    return formArray.controls.map(
      (control: any, index: { toString: () => any }) => index.toString()
    );
  }

  hasError(control: FormControl): boolean {
    return control.invalid;
  }

  onExpandToogle(controlName: string) {
    if (this.controlExpendMap.has(controlName)) {
      this.controlExpendMap.set(
        controlName,
        !this.controlExpendMap.get(controlName)
      );
    } else this.controlExpendMap.set(controlName, true);
  }

  isExpended(controlName: string): boolean {
    return (
      this.controlExpendMap.has(controlName) &&
      this.controlExpendMap.get(controlName) == true
    );
  }
}
