---
title: vTaskDelete
created: 2018-09-20
categories:
  - kernel
relatedLinks: 
  - title: Why use FreeRTOS
    link: /Why-FreeRTOS/Why-FreeRTOS/
---

task.h 

```c
void vTaskDelete( TaskHandle_t xTask );
```

`INCLUDE_vTaskDelete` must be defined as 1 for this function to be available. See the [RTOS Configuration](/Documentation/02-Kernel/03-Supported-devices/02-Customization) 
documentation for more information.

Remove a task from the RTOS kernels management. The task being deleted will be removed from all ready, 
blocked, suspended and event lists.

NOTE: If a task deletes another task, the RTOS kernel allocated memory is freed in the API itself. If a task 
deletes itself, the idle task is responsible for freeing the RTOS kernel allocated memory. It is therefore 
important that the idle task is not starved of microcontroller processing time if your application makes any 
calls to `vTaskDelete()`. Memory allocated by the task code is not automatically freed, and should be freed 
before the task is deleted.

See the demo application file death.c for sample code that utilises `vTaskDelete()`.

**Objects used by the deleted task are not cleaned up**
  
`vTaskDelete()` removes the task from the kernel's ready, blocked, suspended and event lists. It does not release, reset or update any other kernel object that
the task was using, or that holds a reference to the task. The kernel does not track which objects a task is using, and handles are not reference counted, so
leaving those objects in a safe state is the responsibility of the application.

Two examples:

- A **mutex** the deleted task still holds continues to record that task as its
  holder. A later attempt to take the mutex uses the recorded holder to apply
  priority inheritance.
- A **stream buffer** or **message buffer** the deleted task was blocked on
  continues to record that task as the waiting sender or receiver. The next send
  or receive from the other side notifies the recorded task.

These are examples, not a complete list. Before deleting a task ensure that no kernel object still holds a reference to it.

**Access Control List considerations**

When the [MPU wrappers](../../../../Security/04-FreeRTOS-MPU-memory-protection-unit)
are used with `configENABLE_ACCESS_CONTROL_LIST` set to `1`, the handle of the task being deleted is itself a protected kernel object that occupies a slot in
the kernel object pool, and other tasks may hold a grant to it. Deleting the task frees its pool slot but does not revoke those grants. Because a freed slot
is reused by the next kernel object created, a task that still holds a grant to the deleted task's slot is treated as authorised to access whichever object
later occupies that slot.

Before deleting a task, call [`vRevokeAccessToTask()`](../13-FreeRTOS-MPU-specific/05-vGrantAccessTo-and-vRevokeAccessTo) for every task that was granted
access to the task being deleted. The deleted task's own grants need no action as a task's access control list is stored in its Task Control Block

**Parameters:**

- *xTask*

  The handle of the task to be deleted. Passing NULL will cause the calling task to be deleted.


**Example usage:** 

```c
void vOtherFunction( void )
{
    TaskHandle_t xHandle = NULL;

    // Create the task, storing the handle.
    xTaskCreate( vTaskCode, "NAME", STACK_SIZE, NULL, tskIDLE_PRIORITY, &xHandle );

    // Use the handle to delete the task.
    if( xHandle != NULL )
    {
        vTaskDelete( xHandle );
    }
}
```
