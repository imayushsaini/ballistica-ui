/* eslint-disable no-prototype-builtins */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { Component, OnInit } from "@angular/core";
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormGroup,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from "@angular/forms";
import { MatSnackBar } from "@angular/material/snack-bar";
import { forkJoin, of } from "rxjs";
import { catchError } from "rxjs/operators";
import { AdminService } from "src/app/services/admin.service";

@Component({
  selector: "app-server-settings",
  templateUrl: "./server-settings.component.html",
  styleUrls: ["./server-settings.component.scss"],
  standalone: false,
})
export class ServerSettingsComponent implements OnInit {
  isLoading = true;
  isSaving = false;
  formGroup: FormGroup = this.formBuilder.group({});
  schemaProperties: Record<string, any> = {};
  isValid = true;
  modified = false;

  constructor(
    private formBuilder: FormBuilder,
    private adminService: AdminService,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit() {
    this.loadSettings();
  }

  loadSettings() {
    this.isLoading = true;
    forkJoin({
      settings: this.adminService.getSettings(),
      schema: this.adminService.getSettingsSchema().pipe(catchError(() => of(null))),
    }).subscribe({
      next: ({ settings, schema }) => {
        this.isLoading = false;
        this.schemaProperties = schema?.properties || {};
        this.formGroup = this.generateFormStructure(settings, this.schemaProperties);
        this.detectChanges();
      },
      error: (err) => {
        this.isLoading = false;
        console.error("Settings load error:", err);
      },
    });
  }

  generateFormStructure(
    data: any,
    schemaProps: Record<string, any> = {}
  ): FormGroup {
    const formGroup = this.formBuilder.group({});

    for (const key in data) {
      if (data.hasOwnProperty(key)) {
        const value = data[key];
        const propSchema = schemaProps[key];

        if (Array.isArray(value)) {
          const formArray = this.formBuilder.array([]);
          value.forEach((arrayItem: any) => {
            formArray.push(this.formBuilder.control(arrayItem));
          });
          formGroup.addControl(key, formArray);
        } else if (typeof value === "object" && value !== null) {
          formGroup.addControl(
            key,
            this.generateFormStructure(value, propSchema?.properties || {})
          );
        } else {
          formGroup.addControl(
            key,
            this.formBuilder.control(value, this.getValidator(value, propSchema))
          );
        }
      }
    }
    return formGroup;
  }

  getValidator(value: any, propSchema?: any): ValidatorFn[] {
    const validators: ValidatorFn[] = [];
    const choices = propSchema?.enum || propSchema?.choices;
    if (Array.isArray(choices) && choices.length > 0) {
      validators.push((control: AbstractControl): ValidationErrors | null => {
        return choices.includes(control.value)
          ? null
          : { invalidChoice: { allowed: choices } };
      });
    }

    const schemaType = propSchema?.type;
    if (schemaType === "integer") {
      validators.push(Validators.required, Validators.pattern(/^-?\d+$/));
    } else if (schemaType === "number" || typeof value === "number") {
      validators.push(
        Validators.required,
        Validators.pattern(/^-?\d+(\.\d+)?$/)
      );
    }

    if (typeof propSchema?.minimum === "number") {
      validators.push(Validators.min(propSchema.minimum));
    }
    if (typeof propSchema?.maximum === "number") {
      validators.push(Validators.max(propSchema.maximum));
    }

    return validators;
  }

  detectChanges() {
    this.formGroup.valueChanges.subscribe(() => {
      this.modified = true;
      this.isValid =
        this.findInvalidControlsRecursive(this.formGroup).length === 0;
    });
  }

  public findInvalidControlsRecursive(
    formToInvestigate: FormGroup | FormArray
  ): string[] {
    const invalidControls: string[] = [];
    const recursiveFunc = (form: FormGroup | FormArray) => {
      Object.keys(form.controls).forEach((field) => {
        const control = form.get(field);
        if (control?.invalid) invalidControls.push(field);
        if (control instanceof FormGroup) {
          recursiveFunc(control);
        } else if (control instanceof FormArray) {
          recursiveFunc(control);
        }
      });
    };
    recursiveFunc(formToInvestigate);
    return invalidControls;
  }

  onSubmit() {
    this.isSaving = true;
    this.adminService.updateSettings(this.formGroup.value).subscribe({
      next: () => {
        this.isSaving = false;
        this.modified = false;
        this.snackBar.open("Server settings updated successfully", "OK", {
          duration: 3000,
        });
      },
      error: (err) => {
        this.isSaving = false;
        this.snackBar.open(
          "Failed to update settings: " +
            (err?.error?.error || err?.error?.message || err?.message),
          "OK",
          { duration: 4000 }
        );
      },
    });
  }
}
